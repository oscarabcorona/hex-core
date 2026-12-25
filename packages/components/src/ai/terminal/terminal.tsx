"use client";

import * as React from "react";
import { hslTripletToHex } from "../../lib/color.js";
import { cn } from "../../lib/utils.js";

/**
 * Headless terminal display backed by xterm.js. Renders an xterm grid
 * inside a div the consumer styles. No PTY, no shell — the consumer
 * owns the data-flow:
 *
 *   - Pass `output` (string or string[]) to write to the display. Each
 *     change is diffed against the prior render and only the new tail
 *     is `term.write()`-ed, so feeding a streaming buffer doesn't redraw.
 *   - Pass `onInput` to receive bytes the user typed. Wire it to a
 *     WebSocket / IPC / fetch stream — terminal doesn't care.
 *
 * Heavy peer: requires `@xterm/xterm` (~150 KB gzip). The hex-core CLI's
 * `add` flow prompts before installing. Import its stylesheet once in your
 * app, or its helper elements show up above the output.
 *
 * @example
 * import "@xterm/xterm/css/xterm.css";
 *
 * <Terminal
 *   output={["$ ls\r\n", "package.json  src/\r\n", "$ "]}
 *   onInput={(data) => ws.send(data)}
 *   rows={24}
 *   cols={80}
 * />
 */
export interface TerminalProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "onInput"> {
	/**
	 * Bytes to display. String is written verbatim; string[] is joined.
	 * On change, only the suffix beyond the prior render is emitted, so
	 * appending to a streaming buffer is O(delta).
	 */
	output?: string | string[];
	/** Receive bytes the user typed (incl. control sequences). */
	onInput?: (data: string) => void;
	/** Initial cols. xterm allows runtime resize via fit-addon (not bundled). Default 80. */
	cols?: number;
	/** Initial rows. Default 24. */
	rows?: number;
	/** Theme tokens — defaults to neutral light/dark via CSS vars. */
	theme?: "dark" | "light";
	/** Enable cursor blink. Default true. */
	cursorBlink?: boolean;
	/** Read-only: `onInput` doesn't fire, and Tab moves on to the next element. Default false. */
	disableInput?: boolean;
}

// Fallback xterm themes used when the consumer hasn't loaded `@hex-core/tokens`
// or hasn't defined the standard `--background` / `--foreground` CSS vars
// (e.g. consumer mounted Terminal in isolation). Match the `Terminal`
// wrapper's inline `themeBg` defaults below — both must agree or there's
// a visible seam between the xterm canvas and the wrapper.
const DARK_FALLBACK = {
	background: "#0a0a0a",
	foreground: "#e5e5e5",
	cursor: "#e5e5e5",
	selectionBackground: "#404040",
};
const LIGHT_FALLBACK = {
	background: "#fafafa",
	foreground: "#171717",
	cursor: "#171717",
	selectionBackground: "#d4d4d4",
};

/**
 * Read a CSS HSL-triplet variable from `:root` (or the nearest theme
 * scope) and convert it to a 6-digit hex string suitable for xterm's
 * `theme: { background: "#..." }` option, which accepts hex/rgb but NOT
 * CSS variables. Returns `null` if the variable is unset, so the caller
 * can fall back to a hand-tuned theme without rendering pure-black.
 *
 * @param name - CSS variable name without the leading `--` (e.g. `"background"`).
 * @returns A `#xxxxxx` hex color string, or `null` if the var isn't defined.
 */
function readCssVarAsHex(name: string): string | null {
	if (typeof document === "undefined") return null;
	const triplet = getComputedStyle(document.documentElement)
		.getPropertyValue(`--${name}`)
		.trim();
	if (!triplet) return null;
	return hslTripletToHex(triplet);
}

/**
 * Build the colors for xterm from the page's `--background` and `--foreground`,
 * with hand-tuned ones for a page without them.
 *
 * @param theme - The component's theme prop.
 * @returns Hex colors, since xterm can't read CSS variables.
 */
function readTheme(theme: "dark" | "light") {
	const fallback = theme === "dark" ? DARK_FALLBACK : LIGHT_FALLBACK;
	const foreground = readCssVarAsHex("foreground") ?? fallback.foreground;
	return {
		background: readCssVarAsHex("background") ?? fallback.background,
		foreground,
		cursor: foreground,
		selectionBackground: fallback.selectionBackground,
	};
}

/**
 * Renders an xterm.js terminal display.
 * @param props - Terminal output + input handler + display options
 * @returns A div containing the xterm grid
 */
function Terminal({
	output,
	onInput,
	cols = 80,
	rows = 24,
	theme = "dark",
	cursorBlink = true,
	disableInput = false,
	className,
	...rest
}: TerminalProps) {
	const containerRef = React.useRef<HTMLDivElement | null>(null);
	const termRef = React.useRef<import("@xterm/xterm").Terminal | null>(null);
	const writtenRef = React.useRef<string>("");
	// Latest props, because the engine loads after the first render: they may
	// have changed by the time it mounts, and its callbacks outlive this render.
	const latestRef = React.useRef({ output, onInput, theme, cursorBlink, disableInput });
	latestRef.current = { output, onInput, theme, cursorBlink, disableInput };

	// Initialize xterm once on mount. Dynamic import keeps the engine out
	// of consumers' bundles unless they actually mount the component.
	React.useEffect(() => {
		if (!containerRef.current) return;

		let disposed = false;
		let inputDispose: { dispose: () => void } | null = null;

		void (async () => {
			const xtermModule = await import("@xterm/xterm");
			if (disposed || !containerRef.current) return;

			const term = new xtermModule.Terminal({
				cols,
				rows,
				cursorBlink: latestRef.current.cursorBlink,
				disableStdin: latestRef.current.disableInput,
				theme: readTheme(latestRef.current.theme),
				// The visible rows are hidden from screen readers. This adds a copy they can read.
				screenReaderMode: true,
				fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
				fontSize: 13,
			});
			term.open(containerRef.current);
			termRef.current = term;
			// A shell needs Tab, but without input it would only trap the keyboard.
			term.attachCustomKeyEventHandler((event) => !(latestRef.current.disableInput && event.key === "Tab"));

			// Read the LATEST output via the ref — between mount and
			// import-resolve, the parent may have updated the prop. Without
			// this, fast prop changes get clobbered.
			const latest = normalizeOutput(latestRef.current.output);
			if (latest) {
				term.write(latest);
				writtenRef.current = latest;
			}

			inputDispose = term.onData((data) => {
				latestRef.current.onInput?.(data);
			});
		})();

		return () => {
			disposed = true;
			inputDispose?.dispose();
			termRef.current?.dispose();
			termRef.current = null;
			writtenRef.current = "";
		};
		// cols and rows are only read here: the grid doesn't resize later.
	}, []);

	React.useEffect(() => {
		const term = termRef.current;
		if (!term) return;
		term.options.cursorBlink = cursorBlink;
		term.options.disableStdin = disableInput;
	}, [cursorBlink, disableInput]);

	// The colors come from the page's tokens, so they change with its theme.
	React.useEffect(() => {
		const refresh = () => {
			if (termRef.current) termRef.current.options.theme = readTheme(theme);
		};
		refresh();
		const observer = new MutationObserver(refresh);
		observer.observe(document.documentElement, { attributeFilter: ["class", "data-theme", "style"] });
		return () => observer.disconnect();
	}, [theme]);

	// Diff `output` against what's already on screen and write only the new tail.
	React.useEffect(() => {
		const term = termRef.current;
		if (!term) return;
		const next = normalizeOutput(output);
		if (next === writtenRef.current) return;
		if (next.startsWith(writtenRef.current)) {
			const delta = next.slice(writtenRef.current.length);
			if (delta) term.write(delta);
		} else {
			// Non-suffix change (e.g. consumer cleared the buffer or replaced it
			// with unrelated content) — reset the screen and write fresh.
			term.reset();
			if (next) term.write(next);
		}
		writtenRef.current = next;
	}, [output]);

	// Inline background matches the xterm theme bg. xterm renders its grid
	// into a canvas (or DOM rows without their own background-color), so
	// a11y tools walk up the DOM looking for a background and would
	// otherwise hit the docs-page bg, producing a contrast false positive
	// against the xterm fg. The CSS var fallback is an HSL triplet — `hsl()`
	// rejects hex literals as a fallback, so the triplet is what makes this
	// work when a consumer mounts Terminal without loading `@hex-core/tokens`.
	const fallbackTriplet = theme === "dark" ? "0 0% 4%" : "0 0% 98%";
	const themeBg = `hsl(var(--background, ${fallbackTriplet}))`;
	return (
		<div
			{...rest}
			ref={containerRef}
			data-hex-terminal
			data-theme={theme}
			style={{ backgroundColor: themeBg, ...(rest.style ?? {}) }}
			className={cn(
				"overflow-x-auto overflow-y-hidden rounded-md border p-2",
				"font-mono text-sm leading-tight",
				// xterm.js mounts hidden helper elements (`<textarea>` for
				// keyboard / IME input, `.xterm-char-measure-element` for
				// sizing). Both inherit the page's foreground token, which
				// axe flags as sub-AA against the locked-dark surface even
				// though they're visually offscreen. Force their visible
				// color transparent so axe stops complaining; AT can still
				// read the textarea (xterm's intended IME path), but the
				// rendered output appears in xterm's canvas — not the
				// textarea — so AT won't see meaningful content there.
				"[&_textarea]:!text-transparent [&_textarea]:!caret-transparent",
				"[&_.xterm-char-measure-element]:!text-transparent",
				// iOS zooms in on a focused field with text under 16px.
				"max-md:[&_textarea]:!text-base",
				className,
			)}
		/>
	);
}

function normalizeOutput(value: string | string[] | undefined): string {
	if (value == null) return "";
	return Array.isArray(value) ? value.join("") : value;
}

export { Terminal };
