import type { HtmlSchemaOverrides } from "@hex-core/registry";

/** What a static item may replace; examples and relations are always generated. */
export type StaticOverride = Pick<HtmlSchemaOverrides, "description"> & {
	ai?: Pick<HtmlSchemaOverrides["ai"], "whenToUse" | "whenNotToUse" | "accessibilityNotes" | "commonMistakes">;
	/** Adds the `data-hex-*` hook the item's own script binds to. */
	rewrite?: (html: string) => string;
};

/**
 * Hand-written prose for the static items whose web text names React API.
 *
 * Everything else a static item says is inherited from its web schema. The
 * schema-quality gate fails any HTML item whose text still mentions a prop,
 * a component tag or `className`; the fix is an entry here, keyed by the
 * web slug, not an edit to the web schema.
 */
export const STATIC_OVERRIDES: Readonly<Record<string, StaticOverride>> = {
	alert: {
		ai: {
			accessibilityNotes:
				"The root carries role='alert', so screen readers announce it as soon as it is inserted. For a banner that is informative rather than urgent, change it to role='status' (or aria-live='polite') so it does not interrupt.",
		},
	},
	card: {
		ai: {
			whenNotToUse:
				"Don't use for full-page layouts (use plain divs). Don't use a card to hold one tiny thing (use a badge or inline content). Don't make the whole card clickable: put a real <a> or <button> inside it.",
			accessibilityNotes:
				"A card is a plain div. For a landmark card add role='region' and aria-labelledby pointing at the id of its title. The title is an <h3>; change the level to keep the page's heading order correct.",
		},
	},
	"code-block": {
		description:
			"Syntax-highlighted code block with a language label and a copy button. The highlighting is already in the markup, with light and dark colors on every token.",
		ai: {
			whenToUse:
				"Use for install commands and code snippets on a docs or marketing page. The tokens are highlighted ahead of time, so the page needs no highlighter.",
			whenNotToUse:
				"Don't use for code that changes on the page: the highlighting is fixed in the markup. Run a highlighter such as Shiki in your build to produce new snippets.",
			commonMistakes: [
				"Loading the markup without code-block.js, so the copy button does nothing",
				"Editing the code text by hand and leaving the old token colors around it; generate the block again",
				"Dropping data-shiki from the wrapper: hex.css uses it to apply the token colors",
			],
			accessibilityNotes:
				"The code is plain text in a <pre> with tabindex='0', so a long line can be scrolled from the keyboard. The copy button is named by its aria-label, which code-block.js changes to 'Copied' or 'Copy failed' for a moment after a click.",
		},
		rewrite: (html) => html.replaceAll('aria-label="Copy code"', 'data-hex-copy aria-label="Copy code"'),
	},
	"commerce-incentives": {
		description:
			"Value proposition band: a row of incentives (free shipping, returns, support, secure checkout), each with an optional icon, title and short body. Three or four columns. Presentational and theme-driven.",
	},
	"marketing-logo-cloud": {
		description:
			"A row of customer or partner logos with an optional caption. Each logo is your own <img>, inline SVG or wordmark. Presentational and theme-driven.",
	},
	"marketing-newsletter": {
		description:
			"Newsletter signup band: heading, subcopy, an email form and an optional disclaimer line. Centered single column, or copy left and form right from the lg breakpoint. Presentational and theme-driven.",
		ai: {
			accessibilityNotes:
				"The band is layout; the form inside it needs its own labels. Give the email input a <label for> or an aria-label. The disclaimer follows the form in source order so screen readers reach it after the field.",
		},
	},
	"marketing-team": {
		description:
			"A team section: an optional heading block above a grid of member cards (avatar, name, role, optional bio and social links). Supply your own avatars and icons. Presentational and theme-driven.",
	},
	stack: {
		description:
			"Vertical flex flow with a gap from the spacing scale: the same classes as `flex flex-col gap-X`, with consistent spacing tokens.",
	},
};
