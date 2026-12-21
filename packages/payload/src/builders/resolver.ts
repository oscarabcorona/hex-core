import { loadRegistry, loadRegistryItem, type RegistryIndex } from "../loaders/registry-loader.js";
import { loadRecipes, type RecipeIndex } from "../loaders/recipe-loader.js";
import {
	AMBIGUOUS_BUSINESS_WORDS,
	APP_FEATURE_WORDS,
	APP_PAGE,
	APP_WORDS,
	fold,
	GENERAL_PAGE,
	GENERIC_WORDS,
	type Intent,
	INTENTS,
	LOCAL_BUSINESS_INTENT,
	PAGE_SECTION_COUNT,
	RECIPE_SCORE_THRESHOLD,
	SITE_WORDS,
	stem,
	STOP_WORDS,
	STORE_WORDS,
	UI_WORDS,
} from "./resolver-vocabulary.js";

/**
 * Cap on the number of recipe matches returned by `resolveSpec`. Recipes
 * are a smaller, more opinionated surface than components so we surface
 * fewer of them — the agent should nearly always pick one.
 */
const MAX_RECIPE_MATCHES = 4;

type RegistryIndexItemLike = Pick<
	RegistryIndex["items"][number],
	"name" | "displayName" | "description" | "tags" | "tokenBudget"
>;

export interface ComponentMatch {
	component: string;
	displayName: string;
	score: number;
	matchReason: string[];
	whenToUse: string;
	whenNotToUse: string;
	relatedComponents: string[];
	tokenBudget?: number;
}

export interface RecipeMatch {
	slug: string;
	title: string;
	summary: string;
	score: number;
	matchReason: string[];
}

export interface ResolveResult {
	brief: string;
	components: ComponentMatch[];
	recipes: RecipeMatch[];
}

/**
 * Tokenize a freeform brief into the words worth scoring: lowercase, without
 * accents, at least 3 characters, and without stop words. Filler used to be
 * scored like any other word, so "website for a bakery with photos" returned
 * `badge` and `cluster` because their descriptions contain "for" and "with".
 * @param input - Freeform text to tokenize
 * @returns Deduped tokens in brief order
 */
function tokenize(input: string): string[] {
	const tokens = fold(input)
		.split(/[^a-z0-9]+/)
		.filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
	return Array.from(new Set(tokens));
}

/**
 * Check a word list for a token, in the exact form or as a singular/plural pair.
 * @param set - Words from one field of a catalog entry
 * @param token - Brief token
 * @returns Whether the field holds the word
 */
function hasWord(set: Set<string>, token: string): boolean {
	if (set.has(token)) return true;
	const stemmed = stem(token);
	for (const word of set) if (stem(word) === stemmed) return true;
	return false;
}

/** Most a `public` intent can add to a brief that is not about a public page. */
const WEAK_INTENT_CAP = 3;

/** An intent the brief expresses, with the words that triggered it. */
interface ActiveIntent {
	intent: Intent;
	words: string[];
	/** Multiplier for the intent's recipe weights. */
	recipeScale: number;
	/** The brief is not about a public page, so this is only a hint. */
	weak: boolean;
}

/**
 * Find the ideas a brief expresses. A local-business word unlocks the `local`
 * intents, unless the brief is about something else for that business: an app,
 * an online store, or one named piece of interface such as a booking calendar.
 * `public` intents are only a hint unless the brief is about a public page.
 * @param tokens - Brief tokens produced by `tokenize`
 * @returns The intents to apply, in table order
 */
function detectIntents(tokens: string[]): ActiveIntent[] {
	const triggered = (set: ReadonlySet<string>): string[] =>
		tokens.filter((t) => set.has(t) || set.has(stem(t)));
	const names = (set: ReadonlySet<string>): boolean => triggered(set).length > 0;

	// "Gym website with a member login" is still a website.
	const isSite = names(SITE_WORDS) || (tokens.includes("web") && !tokens.includes("app"));
	const isLanding = tokens.includes("landing");
	const saysPage = isSite || isLanding;
	const isApp = !isSite && (names(APP_WORDS) || (!isLanding && names(APP_FEATURE_WORDS)));
	const sections = new Set(
		INTENTS.filter((intent) => intent.scope !== "any").flatMap((intent) => triggered(intent.triggers)),
	);
	const isOneWidget = !saysPage && names(UI_WORDS) && sections.size < PAGE_SECTION_COUNT;

	// "Online store" and "online shoe store" sell online. "Store user
	// preferences" and "table of stores" do not.
	const online = tokens.indexOf("online");
	const store = tokens.findIndex((t) => stem(t) === "store");
	const isOnlineStore = online >= 0 && store > online && store - online <= 2;
	const isOnlineShop = online >= 0 && tokens.includes("shop");
	const storeWords = triggered(STORE_WORDS);
	if (isOnlineStore || (store >= 0 && saysPage)) storeWords.push(tokens[store]);
	if (isOnlineShop) storeWords.push("shop");
	const isStore = storeWords.length > 0 && (isOnlineStore || isOnlineShop || !isOneWidget);

	const businessWords = triggered(LOCAL_BUSINESS_INTENT.triggers);
	const isAmbiguous = (t: string): boolean =>
		AMBIGUOUS_BUSINESS_WORDS.has(t) || AMBIGUOUS_BUSINESS_WORDS.has(stem(t));
	const localWords = saysPage || !businessWords.every(isAmbiguous) ? businessWords : [];
	const isLocal = localWords.length > 0 && !isApp && !isOneWidget;
	const isPublic = saysPage || isLocal || isStore;

	const active: ActiveIntent[] = [];
	if (isLocal) {
		active.push({ intent: LOCAL_BUSINESS_INTENT, words: localWords, recipeScale: isStore ? 0.5 : 1, weak: false });
	}
	for (const intent of INTENTS) {
		if (intent.scope === "local" && !isLocal) continue;
		const isStoreIntent = intent.triggers === STORE_WORDS;
		if (isStoreIntent && !isStore) continue;
		const words = isStoreIntent ? storeWords : triggered(intent.triggers);
		if (words.length === 0) continue;
		active.push({ intent, words, recipeScale: 1, weak: intent.scope === "public" && !isPublic });
	}
	return active;
}

/**
 * Whether an app is what the brief asks for ("web app for invoices", "a CRM
 * app") and not where the answer goes ("a command palette for my app", "app
 * header"). In the first case "app" closes the noun phrase and no preposition
 * leads into it.
 * @param brief - The brief as written
 * @returns True when the app itself is the subject
 */
function asksForApp(brief: string): boolean {
	const text = fold(brief).replace(/[^a-z0-9.,;:!?]+/g, " ").trim();
	const place = /\b(?:to|for|in|into|inside|of|on|within|para|en|de) (?:(?:the|my|our|your|an?|this|la|mi|una|nuestra) )?(?:[a-z0-9]+ )?(?:app|application|aplicacion)\b/;
	const subject = /\b(?:app|application|aplicacion)(?:$|[.,;:!?]| (?:for|to|that|with|where|which|who|and|so|called|named|like|para|con|que|donde|y|de)\b)/;
	return subject.test(text) && !place.test(text);
}

/**
 * Add the intent weights that name one catalog entry to its word score. A weak
 * intent never stacks on word matches: it only finds an entry that the words
 * alone would miss, such as "testimonios".
 * @param slug - Component or recipe slug
 * @param kind - Which weight table to read
 * @param intents - Intents found in the brief
 * @param matched - Score and reasons from the word match
 * @returns Total score, with one reason per intent before the word reasons
 */
function scoreIntents(
	slug: string,
	kind: "components" | "recipes",
	intents: ActiveIntent[],
	matched: { score: number; reasons: string[] },
): { score: number; reasons: string[] } {
	let score = matched.score;
	const reasons: string[] = [];
	for (const { intent, words, recipeScale, weak } of intents) {
		const weight = intent[kind]?.[slug];
		if (weight === undefined) continue;
		const points = kind === "recipes" ? weight * recipeScale : weight;
		if (weak && matched.score >= WEAK_INTENT_CAP) continue;
		score = weak ? Math.max(score, Math.min(points, WEAK_INTENT_CAP)) : score + points;
		reasons.push(`${words.map((w) => `"${w}"`).join(", ")} means ${intent.label}`);
	}
	return { score, reasons: [...reasons, ...matched.reasons] };
}

interface ComponentAiMeta {
	whenToUse: string;
	whenNotToUse: string;
	relatedComponents: string[];
}

/**
 * Build a component's AI meta by reading the full registry item.
 *
 * CALL THIS ONLY FOR RESULTS YOU ARE ABOUT TO RETURN. The previous comment
 * here claimed the full item is "small (tens of KB) so reading once per
 * resolve call is cheap" — that stopped being true at 187 items, and the
 * claim outliving the fact is what hid the cost. The items average ~17 KB;
 * calling this per scoring candidate read ~2.3 MB per brief to fill in three
 * strings on eight rows. `loadRegistryItem` memoizes, so the price is paid
 * once per process, but "once" was still 133 files on the first query of
 * every MCP session.
 * @param name - Component slug to look up
 * @returns AI meta, or empty strings / empty arrays when the item is missing
 */
function getComponentAi(name: string): ComponentAiMeta {
	const item = loadRegistryItem(name);
	const fallback: ComponentAiMeta = {
		whenToUse: "",
		whenNotToUse: "",
		relatedComponents: [],
	};
	if (!item) return fallback;

	const ai = item.ai;
	return {
		whenToUse: typeof ai?.whenToUse === "string" ? ai.whenToUse : "",
		whenNotToUse: typeof ai?.whenNotToUse === "string" ? ai.whenNotToUse : "",
		relatedComponents: Array.isArray(ai?.relatedComponents)
			? ai.relatedComponents.filter((c): c is string => typeof c === "string")
			: [],
	};
}

/**
 * Split text into a Set of lowercase alphanumeric words. Used by the
 * scoring functions so "and" can't substring-match "command" and "board"
 * can't substring-match "keyboard". Same tokenization rules as `tokenize`
 * — only the dedup shape differs (Set vs ordered array).
 * @param text - Arbitrary text to split
 * @returns Set of lowercase words (each length >= 1)
 */
export function wordSet(text: string): Set<string> {
	return new Set(
		text
			.toLowerCase()
			.split(/[^a-z0-9]+/)
			.filter((w) => w.length > 0),
	);
}

/**
 * Score a single registry index item against the brief's tokens.
 * Weighting favors structural signals (name, tags) over prose (description)
 * because an agent's brief almost always contains the component's tag
 * vocabulary ("form", "dialog") before it contains prose phrasing. Each
 * token contributes at most one match reason (the highest-weight hit),
 * so a component with "form" in name + tags + description still scores +10
 * for that token, not +14. Matches are word-boundary only — `name` is
 * compared token-equal, every other field is tokenized into a word set —
 * so short tokens like "and" cannot substring-match "command". Singular and
 * plural forms count as the same word, and an entry that matched only generic
 * words ("page", "site") scores zero.
 * @param item - Registry index entry to score
 * @param tokens - Brief tokens produced by `tokenize`
 * @returns Aggregate score and a list of per-token match reasons
 */
function scoreComponent(item: RegistryIndexItemLike, tokens: string[]): {
	score: number;
	reasons: string[];
} {
	const reasons: string[] = [];
	let score = 0;
	let specific = tokens.every((t) => GENERIC_WORDS.has(t));
	const award = (points: number, reason: string, token: string): void => {
		score += points;
		reasons.push(reason);
		if (!GENERIC_WORDS.has(token)) specific = true;
	};

	const name = item.name.toLowerCase();
	const nameWords = wordSet(item.name);
	const displayWords = wordSet(item.displayName);
	const descriptionWords = wordSet(item.description);
	const tagSet = new Set(item.tags.map((t) => t.toLowerCase()));

	for (const token of tokens) {
		if (name === token || stem(name) === stem(token)) {
			award(10, `name === "${token}"`, token);
			continue;
		}
		if (hasWord(nameWords, token)) {
			award(6, `name contains word "${token}"`, token);
			continue;
		}
		if (hasWord(tagSet, token)) {
			award(5, `tag matches "${token}"`, token);
			continue;
		}
		if (hasWord(displayWords, token)) {
			award(3, `displayName contains word "${token}"`, token);
			continue;
		}
		if (hasWord(descriptionWords, token)) {
			award(1, `description mentions word "${token}"`, token);
		}
	}

	return specific ? { score, reasons } : { score: 0, reasons: [] };
}

/**
 * Score a recipe index entry against the brief's tokens. Uses the same
 * word-boundary matching as `scoreComponent` — recipe slugs like
 * "command-palette" are tokenized to {"command", "palette"}, so "and"
 * from a brief cannot substring-match "command". Weighting favors slug +
 * tags over title + summary because tags and slugs are deliberate
 * vocabulary.
 * @param recipe - Recipe index entry to score
 * @param tokens - Brief tokens produced by `tokenize`
 * @returns Aggregate score and a list of per-token match reasons
 */
function scoreRecipe(
	recipe: RecipeIndex["items"][number] & { brief?: string },
	tokens: string[],
): {
	score: number;
	reasons: string[];
} {
	const reasons: string[] = [];
	let score = 0;
	let specific = tokens.every((t) => GENERIC_WORDS.has(t));
	const award = (points: number, reason: string, token: string): void => {
		score += points;
		reasons.push(reason);
		if (!GENERIC_WORDS.has(token)) specific = true;
	};

	const slugWords = wordSet(recipe.slug);
	const titleWords = wordSet(recipe.title);
	const summaryWords = wordSet(recipe.summary);
	const tagSet = new Set(recipe.tags.map((t) => t.toLowerCase()));

	for (const token of tokens) {
		if (hasWord(slugWords, token)) {
			award(8, `recipe slug contains word "${token}"`, token);
			continue;
		}
		if (hasWord(tagSet, token)) {
			award(6, `recipe tag matches "${token}"`, token);
			continue;
		}
		if (hasWord(titleWords, token)) {
			award(4, `recipe title contains word "${token}"`, token);
			continue;
		}
		if (hasWord(summaryWords, token)) {
			award(2, `recipe summary mentions word "${token}"`, token);
		}
	}

	return specific ? { score, reasons } : { score: 0, reasons: [] };
}

export interface ResolverOptions {
	limit?: number;
	registry?: RegistryIndex;
	recipes?: RecipeIndex;
	/**
	 * Which render target the brief is for. Defaults to `"web"`.
	 *
	 * The two catalogs share vocabulary — a "checkbox" is a checkbox on both —
	 * so without this filter a plain web brief ranked `native-checkbox`
	 * alongside `checkbox`, and `hex poc` then wrote React Native source into
	 * a Next.js project. Native items also ship UNPREFIXED file paths, so a
	 * `native-select` that outranks `select` claims
	 * `components/ui/select.tsx` outright.
	 */
	platform?: "web" | "native";
}

/**
 * Resolve a plain-English brief into a ranked shortlist of components and
 * recipes. Deterministic: same input + same registry snapshot always
 * produces the same output, so agents can cite a specific slug with
 * confidence and CI can regression-test the resolver against fixed
 * briefs. Everyday words ("bakery", "photos", "horarios") reach the catalog
 * through the local table in `resolver-vocabulary.ts`.
 * @param brief - Freeform description of the UI the agent wants to build
 * @param options - Optional overrides for the registry / recipe snapshots and result limit
 * @returns A ranked result containing component and recipe matches
 */
export function resolveSpec(brief: string, options: ResolverOptions = {}): ResolveResult {
	const tokens = tokenize(brief);
	if (tokens.length === 0) {
		return { brief, components: [], recipes: [] };
	}

	const intents = detectIntents(tokens);
	const registry = options.registry ?? loadRegistry();
	const recipes = options.recipes ?? loadRecipes();
	const limit = options.limit ?? 8;
	const platform = options.platform ?? "web";

	// Score first, WITHOUT touching the AI meta. Reading it here meant loading
	// the full item JSON for every candidate that scored above zero — on a
	// ten-token brief that is 133 of 187 items, ~2.3 MB read and parsed, to
	// produce three strings each for the 8 that survive the slice below.
	// Measured: 44.5 ms cold, against 1.4 ms warm. The AI fields are output
	// only — `scoreComponent` never reads them and neither does the sort — so
	// deferring them past the slice is free.
	interface ScoredComponent {
		item: (typeof registry.items)[number];
		score: number;
		reasons: string[];
	}
	const componentScored: ScoredComponent[] = [];
	for (const item of registry.items) {
		// Filter before scoring, not after: a native item that outranks its
		// web twin would otherwise consume a slot in the `limit` slice and
		// push the component the caller can actually use off the list.
		if ((item.platform ?? "web") !== platform) continue;
		const { score, reasons } = scoreIntents(
			item.name,
			"components",
			intents,
			scoreComponent(item, tokens),
		);
		if (score <= 0) continue;
		componentScored.push({ item, score, reasons });
	}
	componentScored.sort(
		(a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name),
	);

	const componentMatches: ComponentMatch[] = componentScored
		.slice(0, limit)
		.map(({ item, score, reasons }) => {
			const ai = getComponentAi(item.name);
			return {
				component: item.name,
				displayName: item.displayName,
				score,
				matchReason: reasons,
				whenToUse: ai.whenToUse,
				whenNotToUse: ai.whenNotToUse,
				relatedComponents: ai.relatedComponents,
				tokenBudget: item.tokenBudget,
			};
		});

	// The local-business page replaces the general one: `hex map` gives every
	// matching page its own screen, and one business needs one page.
	const isLocal = intents.some(({ intent }) => intent === LOCAL_BUSINESS_INTENT);
	const recipeScored: RecipeMatch[] = [];
	for (const recipe of recipes.items) {
		if (isLocal && recipe.slug === GENERAL_PAGE) continue;
		// `chatbot` and `chatbot-native` describe the same product for two
		// renderers and score almost identically, so a web brief was offered
		// the Expo one as its runner-up.
		if ((recipe.platform ?? "web") !== platform) continue;
		const { score, reasons } = scoreIntents(
			recipe.slug,
			"recipes",
			intents,
			scoreRecipe(recipe, tokens),
		);
		if (score <= 0) continue;
		recipeScored.push({
			slug: recipe.slug,
			title: recipe.title,
			summary: recipe.summary,
			score,
			matchReason: reasons,
		});
	}
	// "Web app for invoices" names no screen the catalog knows better, so the app
	// page has to claim it. A more exact recipe or a named part still wins.
	const namesPart = tokens.some((t) =>
		[t, stem(t)].some((word) => UI_WORDS.has(word) || APP_FEATURE_WORDS.has(word)),
	);
	const appPage = recipeScored.find((r) => r.slug === APP_PAGE);
	if (
		appPage &&
		asksForApp(brief) &&
		!namesPart &&
		recipeScored.every((r) => r === appPage || r.score < RECIPE_SCORE_THRESHOLD)
	) {
		appPage.score = Math.max(appPage.score, RECIPE_SCORE_THRESHOLD);
	}
	recipeScored.sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));

	return {
		brief,
		components: componentMatches,
		recipes: recipeScored.slice(0, Math.min(limit, MAX_RECIPE_MATCHES)),
	};
}
