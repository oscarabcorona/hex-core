import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { init } from "./code-block.js";

const writeText = vi.fn<(text: string) => Promise<void>>();

/**
 * Mount a code block and click its copy button.
 * @returns The button, after the click settled
 */
async function copy(): Promise<HTMLButtonElement> {
	document.body.innerHTML =
		'<div><div><button data-hex-copy aria-label="Copy code"></button></div><div><pre>pnpm add x</pre></div></div>';
	init();
	init();
	const button = document.querySelector("button");
	if (!button) throw new Error("no copy button");
	button.click();
	await vi.advanceTimersByTimeAsync(0);
	return button;
}

describe("code-block.js", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		writeText.mockReset().mockResolvedValue();
		vi.stubGlobal("navigator", { clipboard: { writeText } });
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it("copies the code once, says so, then goes back", async () => {
		const button = await copy();
		expect(writeText.mock.calls).toEqual([["pnpm add x"]]);
		expect(button.getAttribute("aria-label")).toBe("Copied");
		vi.advanceTimersByTime(1500);
		expect(button.getAttribute("aria-label")).toBe("Copy code");
	});

	it("says when the browser refused", async () => {
		writeText.mockRejectedValue(new Error("denied"));
		expect((await copy()).getAttribute("aria-label")).toBe("Copy failed");
	});
});
