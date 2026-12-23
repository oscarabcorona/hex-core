import type { HtmlPort } from "../build/port.js";

/** HTML port of Dialog: a native <dialog> opened as a modal by dialog.js. */
export const port: HtmlPort = {
	description:
		"A modal dialog that interrupts the user with important content: a native <dialog> with the focus kept inside, Escape to close, and the page behind it inert and not scrollable.",
	ai: {
		commonMistakes: [
			"Opening it with the open attribute or dialog.show(): only showModal() traps focus and makes the page inert",
			"Leaving out aria-labelledby pointing at the title",
			"Loading the markup without dialog.js, so data-hex-open does nothing",
			"Inserting a dialog after load without calling init() from dialog.js again",
		],
		accessibilityNotes:
			"showModal() makes the page behind inert, keeps focus inside, and closes on Escape; dialog.js returns focus to the trigger on close. Name the dialog with aria-labelledby on its title and describe it with aria-describedby.",
	},
};
