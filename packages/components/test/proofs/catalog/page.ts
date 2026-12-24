import axe from "axe-core";

/** Rules about a whole page or about pixels, which a component on its own in a test page can't show. */
const RULES = { "color-contrast": { enabled: false }, region: { enabled: false } };

/**
 * Parts of the page that belong to Radix, not to us. Its focus guards take
 * focus only to pass it on. What sits behind an open modal is hidden from
 * screen readers while still focusable, because the modal keeps the keyboard;
 * the state proofs check that it does.
 */
const EXCLUDE = ["[data-radix-focus-guard]", "span[aria-hidden=true][tabindex='0']", "[data-aria-hidden=true]"];

/** React talking about this test: updates outside `act`, and the server and the browser in one process. */
export const TEST_ADVICE = /not wrapped in act\(|multiple renderers concurrently/;

/**
 * Shorten an error to its first line, so that equal faults group together.
 * @param parts - What was thrown or logged
 * @returns One line
 */
export function brief(parts: readonly unknown[]): string {
	return parts
		.map((part) => (part instanceof Error ? part.message : String(part)))
		.join(" ")
		.replace(/\s+/g, " ")
		.slice(0, 300);
}

/**
 * Check the page against the accessibility rules.
 * @returns One line per broken rule, with the first element that breaks it
 */
export async function inspectPage(): Promise<string[]> {
	const { violations } = await axe.run(
		{ include: document.body, exclude: EXCLUDE },
		{ rules: RULES, resultTypes: ["violations"] },
	);
	return violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html.slice(0, 160)}`);
}
