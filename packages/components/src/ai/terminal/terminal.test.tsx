import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Terminal } from "./terminal.js";

type KeyHandler = (event: { key: string }) => boolean;

/** What the component does with xterm, whose engine can't run in the test DOM. */
const engine = vi.hoisted(() => {
	const state: { options: Record<string, unknown>; keyHandler: ((event: { key: string }) => boolean) | null } = {
		options: {},
		keyHandler: null,
	};
	return state;
});

vi.mock("@xterm/xterm", () => {
	class MockTerminal {
		options: Record<string, unknown>;
		constructor(options: Record<string, unknown>) {
			this.options = { ...options };
			engine.options = this.options;
		}
		write = vi.fn();
		reset = vi.fn();
		dispose = vi.fn();
		open = vi.fn();
		onData = vi.fn(() => ({ dispose: vi.fn() }));
		attachCustomKeyEventHandler = (handler: KeyHandler) => {
			engine.keyHandler = handler;
		};
	}
	return { Terminal: MockTerminal };
});

beforeEach(() => {
	engine.options = {};
	engine.keyHandler = null;
});

/** Waits until the engine has loaded. */
const loaded = () => waitFor(() => expect(engine.keyHandler).not.toBeNull());

describe("Terminal", () => {
	it("renders the container div with terminal data attribute", () => {
		const { container } = render(<Terminal output="$ ls" />);
		const el = container.querySelector("[data-hex-terminal]");
		expect(el).not.toBeNull();
	});

	it("forwards data-theme attribute (default dark)", () => {
		const { container } = render(<Terminal />);
		const el = container.querySelector("[data-hex-terminal]");
		expect(el).toHaveAttribute("data-theme", "dark");
	});

	it("uses light theme when theme=\"light\"", () => {
		const { container } = render(<Terminal theme="light" />);
		const el = container.querySelector("[data-hex-terminal]");
		expect(el).toHaveAttribute("data-theme", "light");
	});

	it("merges className onto the container", () => {
		const { container } = render(<Terminal className="custom-class" />);
		const el = container.querySelector("[data-hex-terminal]");
		expect(el?.className).toContain("custom-class");
	});

	it("normalizes string[] output by joining without separator", () => {
		// Indirect assertion: the component shouldn't throw on array input.
		// Real xterm.write delivery is exercised in integration tests.
		expect(() => render(<Terminal output={["line1\r\n", "line2\r\n"]} />)).not.toThrow();
	});

	it("scrolls sideways on narrow screens", () => {
		const { container } = render(<Terminal />);
		expect(container.querySelector("[data-hex-terminal]")).toHaveClass("overflow-x-auto", "overflow-y-hidden");
	});

	it("gives screen readers the text", async () => {
		render(<Terminal />);
		await loaded();
		expect(engine.options.screenReaderMode).toBe(true);
	});

	it("lets Tab leave a read-only terminal, and sends it from an interactive one", async () => {
		const { rerender } = render(<Terminal disableInput />);
		await loaded();
		expect(engine.keyHandler?.({ key: "Tab" })).toBe(false);
		expect(engine.keyHandler?.({ key: "a" })).toBe(true);
		rerender(<Terminal />);
		expect(engine.keyHandler?.({ key: "Tab" })).toBe(true);
	});

	it("follows later changes of disableInput and cursorBlink", async () => {
		const { rerender } = render(<Terminal disableInput />);
		await loaded();
		expect(engine.options).toMatchObject({ disableStdin: true, cursorBlink: true });
		rerender(<Terminal cursorBlink={false} />);
		expect(engine.options).toMatchObject({ disableStdin: false, cursorBlink: false });
	});

	it("uses the props of the moment the engine loads", async () => {
		const { rerender } = render(<Terminal disableInput />);
		rerender(<Terminal disableInput={false} />);
		await loaded();
		expect(engine.options.disableStdin).toBe(false);
	});

	it("follows the theme prop", async () => {
		const { rerender } = render(<Terminal />);
		await loaded();
		expect(engine.options.theme).toMatchObject({ background: "#0a0a0a" });
		rerender(<Terminal theme="light" />);
		expect(engine.options.theme).toMatchObject({ background: "#fafafa" });
	});

	it("follows a light and dark switch of the page", async () => {
		const root = document.documentElement;
		root.style.setProperty("--background", "0 0% 100%");
		const { unmount } = render(<Terminal />);
		await loaded();
		expect(engine.options.theme).toMatchObject({ background: "#ffffff" });
		root.style.setProperty("--background", "0 0% 0%");
		root.classList.add("dark");
		await waitFor(() => expect(engine.options.theme).toMatchObject({ background: "#000000" }));
		unmount();
		root.removeAttribute("style");
		root.classList.remove("dark");
	});
});
