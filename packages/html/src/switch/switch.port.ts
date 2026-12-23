import type { HtmlPort } from "../build/port.js";

/** HTML port of Switch: a checkbox input with role="switch". */
export const port: HtmlPort = {
	description: "A toggle switch for instant on/off settings: a native checkbox with role=\"switch\".",
	ai: {
		commonMistakes: [
			"Dropping group/field from the row: the label dims with the disabled input through it",
			"Dropping role=\"switch\": it still works, but is announced as a checkbox (checked or not checked) instead of on or off",
			"Moving the thumb span before the input: it slides with peer-checked, which only matches a later sibling",
			"Using a switch for a choice that only applies after a Save button; use a checkbox there",
		],
		accessibilityNotes:
			"A checkbox input with role=\"switch\": Space toggles it and screen readers announce on or off. Label it with <label for> or aria-label. The thumb is decorative and aria-hidden.",
	},
};
