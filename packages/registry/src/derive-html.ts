/**
 * Derive an HTML + Tailwind schema from a web one.
 *
 * An HTML item is the same component with React taken out: markup the user
 * pastes, the same Tailwind classes, and a small vanilla ES module where the
 * browser has no built-in behavior. Its `ai` block is mostly the web one —
 * when to reach for a Card does not depend on the renderer — so, as with
 * native, the HTML schema is the web schema plus an explicit diff.
 *
 * What never carries over is the React API: `props` (HTML has attributes,
 * documented in the examples), `slots` (named sub-components such as
 * `CardHeader` do not exist in markup) and any prose that tells the reader
 * to pass a prop, wrap a child or call a hook. Prose that does is dropped
 * from the inherited `commonMistakes` and `antiPatterns`; `accessibilityNotes`
 * is inherited as written, and the schema-quality gate fails an item whose
 * inherited text still leaks a React idiom so its author overrides it.
 */
import { PLATFORM_SLUG_PREFIX, toPlatformSlug } from "./platform.js";
import {
	componentSchemaDefinition,
	type ComponentSchemaDefinition,
	type ComponentSchemaInput,
} from "./schema.js";

/** The prefix every HTML registry item's `name` carries. */
export const HTML_SLUG_PREFIX = PLATFORM_SLUG_PREFIX.html;

type VariantInput = NonNullable<ComponentSchemaInput["variants"]>[number];
type DependencyInput = NonNullable<ComponentSchemaInput["dependencies"]>;
type UsageExampleInput = NonNullable<ComponentSchemaInput["examples"]>[number];
type AntiPatternInput = NonNullable<ComponentSchemaInput["ai"]["antiPatterns"]>[number];

/**
 * React idioms that cannot appear in an HTML item's prose or example code.
 * Each one names something an HTML user has no way to do: there is no prop
 * to pass, no component to import and no hook to call. `class` is the HTML
 * attribute, so `className` is listed; `aria-*` and `data-*` are HTML and are
 * not.
 */
export const HTML_REACT_IDIOMS: ReadonlyArray<{ re: RegExp; label: string }> = [
	{ re: /\bclassName\b/, label: "className (HTML uses class)" },
	{ re: /\basChild\b/, label: "asChild (a React composition prop)" },
	{ re: /\bon[A-Z][a-zA-Z]+\b/, label: "a React event prop such as onClick" },
	{ re: /\buse[A-Z][a-zA-Z]+\s*\(/, label: "a React hook call" },
	{ re: /\bforwardRef\b|\bref=\{/, label: "a React ref" },
	{ re: /^\s*import\s/m, label: "an import statement" },
	{ re: /\bprops?\b/i, label: "'prop' (HTML items have attributes, not props)" },
	{ re: /<[A-Z][A-Za-z]*[\s/>]/, label: "a JSX component tag" },
	{ re: /\bRadix\b/i, label: "Radix (HTML items use the browser's own behavior)" },
	{ re: /\bReact(?:Node|Element)?\b/, label: "React" },
	{ re: /\bServer Component\b|\bRSC\b/, label: "React Server Components" },
	{ re: /\btype=(['"])(?:single|multiple)\1/, label: "the accordion's React `type` option" },
];

/**
 * Whether a piece of prose or code mentions any {@link HTML_REACT_IDIOMS}.
 * @param text - Prose or example code
 * @returns The labels of every idiom found (empty when it is clean)
 */
export function findReactIdioms(text: string): string[] {
	return HTML_REACT_IDIOMS.filter(({ re }) => re.test(text)).map(({ label }) => label);
}

/**
 * The diff between a web schema and its HTML counterpart.
 *
 * `examples` and `relatedComponents` are required: the examples are markup,
 * never the web JSX, and only the caller knows which `html-*` siblings exist.
 * Everything else inherits from the web schema unless overridden.
 */
export interface HtmlSchemaOverrides {
	/** Replaces the web description; inherits when omitted. */
	description?: string;
	/** Replaces the web variants; inherits when omitted (the classes are the same). */
	variants?: readonly VariantInput[];
	/** Defaults to no npm, internal or peer dependencies: the files are copied as they are. */
	dependencies?: DependencyInput;
	/** The markup examples. Always declared: web examples are JSX. */
	examples: readonly UsageExampleInput[];
	/** Replaces the derived tags (web tags + `html` + `tailwind`). */
	tags?: readonly string[];
	/** The `ai` block diff. */
	ai: {
		/** Inherits when omitted. */
		whenToUse?: string;
		/** Inherits when omitted. */
		whenNotToUse?: string;
		/** Inherits the web mistakes that mention no React idiom when omitted. */
		commonMistakes?: readonly string[];
		/**
		 * Inherits the web anti-patterns that mention no React idiom, each
		 * `insteadUse` mapped to its HTML sibling, when omitted. The caller
		 * passes `exists` so a pattern pointing at an item with no HTML port
		 * is dropped rather than left dangling.
		 */
		antiPatterns?: readonly AntiPatternInput[];
		/** The HTML items this one relates to. Always declared by the caller. */
		relatedComponents: readonly string[];
		/** Inherits when omitted; override it when the web text names React API. */
		accessibilityNotes?: string;
	};
}

/**
 * Map a web slug to its HTML item name.
 * @param slug - A web item slug such as `button`
 * @returns The HTML slug, `html-button`; already-prefixed slugs pass through
 */
export function toHtmlSlug(slug: string): string {
	return toPlatformSlug(slug, "html");
}

/**
 * True when a registry item name belongs to the HTML catalog.
 * @param name - Any registry item name
 * @returns Whether the name carries the HTML prefix
 */
export function isHtmlSlug(name: string): boolean {
	return name.startsWith(HTML_SLUG_PREFIX);
}

/**
 * Build a self-contained HTML schema from a web schema and an override diff.
 *
 * The result is fully materialised and validated through
 * `componentSchemaDefinition`, so an override that produces an invalid
 * schema fails here rather than in the registry build.
 * @param web - The web component's schema
 * @param overrides - What differs in HTML
 * @param exists - Whether an item name is in the HTML catalog; used to keep
 *   only inherited anti-patterns whose replacement has an HTML port
 * @returns The HTML schema, named `html-<web.name>` with `platform: "html"`
 * @throws {Error} When `web` is not a web schema
 * @example
 * ```ts
 * const htmlCard = deriveHtmlSchema(cardSchema, {
 *   examples: [{ title: "Basic", description: "A card", code: '<div class="rounded-lg border">…</div>' }],
 *   ai: { relatedComponents: ["html-button"] },
 * }, (name) => htmlNames.has(name));
 * ```
 */
export function deriveHtmlSchema(
	web: ComponentSchemaInput,
	overrides: HtmlSchemaOverrides,
	exists: (name: string) => boolean,
): ComponentSchemaDefinition {
	if ((web.platform ?? "web") !== "web") {
		throw new Error(`deriveHtmlSchema: "${web.name}" is a ${web.platform} schema, not a web one`);
	}

	const clean = (text: string): boolean => findReactIdioms(text).length === 0;
	const antiPatterns =
		overrides.ai.antiPatterns !== undefined
			? [...overrides.ai.antiPatterns]
			: web.ai.antiPatterns
					?.filter((a) => clean(a.mistake) && clean(a.why ?? ""))
					.map((a) => ({ ...a, insteadUse: toHtmlSlug(a.insteadUse) }))
					.filter((a) => exists(a.insteadUse));

	const candidate: ComponentSchemaInput = {
		name: toHtmlSlug(web.name),
		platform: "html",
		displayName: web.displayName,
		description: overrides.description ?? web.description,
		category: web.category,
		subcategory: web.subcategory,
		props: [],
		variants: overrides.variants !== undefined ? [...overrides.variants] : web.variants,
		slots: [],
		dependencies: overrides.dependencies ?? { npm: [], internal: [], peer: [] },
		tokensUsed: web.tokensUsed,
		examples: [...overrides.examples],
		ai: {
			whenToUse: overrides.ai.whenToUse ?? web.ai.whenToUse,
			whenNotToUse: overrides.ai.whenNotToUse ?? web.ai.whenNotToUse,
			commonMistakes:
				overrides.ai.commonMistakes !== undefined
					? [...overrides.ai.commonMistakes]
					: web.ai.commonMistakes.filter(clean),
			...(antiPatterns !== undefined && antiPatterns.length > 0 ? { antiPatterns } : {}),
			relatedComponents: [...overrides.ai.relatedComponents],
			accessibilityNotes: overrides.ai.accessibilityNotes ?? web.ai.accessibilityNotes,
		},
		tags:
			overrides.tags !== undefined
				? [...overrides.tags]
				: [...new Set([...(web.tags ?? []), "html", "tailwind"])],
	};

	return componentSchemaDefinition.parse(candidate);
}
