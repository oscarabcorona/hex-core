import type { HtmlPort } from "../build/port.js";

/** HTML port of Tooltip: a manual popover shown on hover and focus by tooltip.js. */
export const port: HtmlPort = {
	ai: {
		commonMistakes: [
			"Repeating the aria-label word for word in the tooltip, so screen readers say it twice",
			"Putting the only label of an icon button in the tooltip; give the button an aria-label too",
			"Putting links or buttons inside a tooltip: the keyboard cannot reach them, because focus stays on the trigger",
			"Leaving out aria-describedby, so screen readers never read the text",
		],
		accessibilityNotes:
			"The trigger's aria-describedby points at the tooltip, so screen readers read its text whether or not it is shown. tooltip.js shows it on keyboard focus at once and on hover after a delay, keeps it while the pointer is on the trigger or the tooltip, and hides it on Escape wherever focus is. Placing it beside the trigger uses CSS anchor positioning (Chrome and Edge 129, Safari 26, Firefox 147); older browsers show it centered on screen, still usable.",
	},
};
