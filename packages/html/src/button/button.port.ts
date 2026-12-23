import type { HtmlPort } from "../build/port.js";

/** HTML port of Button: a native <button>, or an <a> when it navigates. */
export const port: HtmlPort = {
	description:
		"A native button with the Hex variants and sizes. The same classes on an <a> make a link that looks like a button.",
	ai: {
		whenNotToUse:
			"Don't use a <button> for navigation between pages: put the classes on an <a href>. Don't use 'destructive' for non-dangerous actions. Don't use for toggling state (use a switch).",
		commonMistakes: [
			"Leaving out type=\"button\" inside a form, so the button submits it",
			"Using a <div> or <span> with the button classes: it is not focusable and Enter and Space do nothing",
			"Using <button> for navigation instead of an <a href> with the same classes",
			"An icon-only button without aria-label",
		],
		accessibilityNotes:
			"A native <button> is focusable and fires on Enter and Space with no script. Icon-only buttons need aria-label. Use the disabled attribute rather than only the disabled classes, so the button also leaves the tab order.",
	},
};
