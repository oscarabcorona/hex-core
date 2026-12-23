import type { HtmlPort } from "../build/port.js";

/** HTML port of Tabs: the ARIA tabs pattern, keyboard handled by tabs.js. */
export const port: HtmlPort = {
	description: "A tabbed interface with keyboard navigation: arrow keys, Home and End move between tabs.",
	ai: {
		commonMistakes: [
			"Leaving tabindex=\"-1\" off the tabs that are not selected, so Tab stops on every tab",
			"aria-controls and the panel id not matching, so the panel never shows",
			"Forgetting the hidden attribute on the panels that start unselected",
			"Using tabs for steps that must be completed in order; use a stepper",
		],
		accessibilityNotes:
			"Follows the ARIA tabs pattern: tablist, tab and tabpanel roles, aria-selected on the selected tab, and aria-controls and aria-labelledby tying each tab to its panel. tabs.js moves focus and selection with the arrow keys, Home and End, and keeps only the selected tab in the tab order.",
	},
};
