import type { HtmlPort } from "../build/port.js";

/** HTML port of Checkbox: a native checkbox input, styled. */
export const port: HtmlPort = {
	description: "A native checkbox with checked, unchecked and indeterminate states, styled with the theme.",
	ai: {
		commonMistakes: [
			"Dropping group/field from the row: the label dims with the disabled input through it",
			"Removing the peer class from the input: the check mark is shown with peer-checked, so it never appears",
			"A checkbox with no <label for> or aria-label",
			"Setting the indeterminate look with a class: indeterminate is a property, set it from script with input.indeterminate = true",
		],
		accessibilityNotes:
			"A native checkbox: Space toggles it and screen readers announce its state. Tie it to visible text with <label for>. The check and dash icons are aria-hidden; the state comes from the input itself.",
	},
};
