import type { Locator } from "@playwright/test";

/**
 * Wait until React runs an element. Input that comes earlier is lost: React
 * puts a controlled field back to its own value when it takes over the page.
 * @param locator - An element that React renders
 */
export async function waitForHydration(locator: Locator): Promise<void> {
	const element = await locator.elementHandle();
	await locator.page().waitForFunction(
		(node) => node !== null && Object.keys(node).some((key) => key.startsWith("__reactProps$")),
		element,
	);
}
