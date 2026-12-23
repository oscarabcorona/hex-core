import type { HtmlPort } from "../build/port.js";

/** HTML port of Select: a native <select>, styled to match the trigger. */
export const port: HtmlPort = {
	description:
		"A native select for choosing one option from a list, styled with the theme. The browser supplies the option list, keyboard support and type-ahead.",
	ai: {
		commonMistakes: [
			"Removing appearance-none, so the browser draws its own arrow beside the icon",
			"A select with no <label for> or aria-label",
			"Using a disabled first option as the only label: screen readers do not always read it",
		],
		accessibilityNotes:
			"A native select: the browser draws the option list and handles the keyboard, type-ahead and screen readers on every platform, including the mobile pickers. The chevron is decorative and aria-hidden.",
	},
};
