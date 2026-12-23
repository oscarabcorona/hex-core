import type { HtmlPort } from "../build/port.js";

/** HTML port of Popover: the popover attribute and popovertarget, no script. */
export const port: HtmlPort = {
	ai: {
		commonMistakes: [
			"Reusing the same id for two popovers on one page: popovertarget opens the first",
			"Changing the id without changing the anchor name on the trigger and the position-anchor on the popover",
			"Putting a whole form flow in a popover; use a dialog",
		],
		accessibilityNotes:
			"popovertarget opens and closes the popover and sets aria-expanded on the trigger. Escape and a click outside close it, and focus returns to the trigger. Placing it beside the trigger uses CSS anchor positioning (Chrome and Edge 129, Safari 26, Firefox 147); older browsers show it centered on screen, still usable.",
	},
};
