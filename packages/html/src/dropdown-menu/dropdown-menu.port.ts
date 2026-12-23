import type { HtmlPort } from "../build/port.js";

/** HTML port of DropdownMenu: a popover with the menu keyboard model from dropdown-menu.js. */
export const port: HtmlPort = {
	ai: {
		commonMistakes: [
			"Using menu items for navigation links; a menu is for actions, put links in a nav",
			"Leaving tabindex=\"-1\" off the items, so Tab walks through them",
			"A trigger without aria-haspopup=\"menu\"",
		],
		accessibilityNotes:
			"The popover attribute handles opening, Escape and clicks outside. dropdown-menu.js adds the menu keyboard model (focus to the first item on open, Up and Down, Home and End, type-ahead), keeps aria-expanded on the trigger in step, and returns focus to it on close. Down on the trigger opens the menu too. Placing it beside the trigger uses CSS anchor positioning (Chrome and Edge 129, Safari 26, Firefox 147); older browsers show it centered on screen, still usable.",
	},
};
