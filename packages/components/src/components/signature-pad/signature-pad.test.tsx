// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	type DrawnSignature,
	type Signature,
	SignaturePad,
	type SignaturePadProps,
	isSignatureStale,
	signatureToPng,
	signatureToSvg,
} from "./signature-pad.js";

const DRAWN: DrawnSignature = {
	type: "drawn",
	width: 600,
	height: 240,
	strokes: [
		[{ x: 10, y: 10 }, { x: 50, y: 60 }, { x: 90, y: 10 }],
		[{ x: 200, y: 100 }],
	],
};

/**
 * The drawing area.
 * @returns The element that listens to the pointer
 */
function area(): HTMLElement {
	const found = document.querySelector<HTMLElement>("[data-slot=area]");
	if (!found) throw new Error("no area");
	return found;
}

/** Draw one line through the given points of the screen. */
function draw(points: [number, number][], pointerId = 1) {
	const [first, ...rest] = points;
	if (!first) return;
	fireEvent.pointerDown(area(), { pointerId, button: 0, clientX: first[0], clientY: first[1] });
	for (const [clientX, clientY] of rest) fireEvent.pointerMove(area(), { pointerId, clientX, clientY });
	fireEvent.pointerUp(area(), { pointerId });
}

/**
 * A pad that keeps its value where the test can read it.
 * @returns The latest value, and a way to change the props
 */
function setup(initial: SignaturePadProps = {}) {
	const latest: { value: Signature | null } = { value: null };
	const onValueChange = (value: Signature | null) => {
		latest.value = value;
	};
	const { rerender } = render(<SignaturePad {...initial} onValueChange={onValueChange} />);
	return {
		latest,
		update: (props: SignaturePadProps) => rerender(<SignaturePad {...props} onValueChange={onValueChange} />),
	};
}

beforeEach(() => {
	// jsdom has no layout and no pointer capture. The pad is 300 by 120 on screen, at half its own size.
	HTMLElement.prototype.setPointerCapture = () => {};
	vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, 300, 120));
});
afterEach(() => vi.restoreAllMocks());

describe("SignaturePad", () => {
	it("keeps a line in its own units, whatever its size on screen", () => {
		const { latest } = setup();
		draw([[10, 20], [160, 80], [310, 140]]);
		expect(latest.value).toEqual({
			type: "drawn",
			width: 600,
			height: 240,
			strokes: [[{ x: 0, y: 0 }, { x: 300, y: 120 }, { x: 600, y: 240 }]],
		});
		expect(screen.getByRole("img", { name: "Signature drawn" })).toBeInTheDocument();
	});

	it("does not scroll the page while signing, and only then", async () => {
		setup();
		expect(area()).toHaveClass("touch-none");
		await userEvent.click(screen.getByRole("radio", { name: "Type" }));
		expect(area()).not.toHaveClass("touch-none");
	});

	it("ignores a second finger and the other mouse buttons", () => {
		const { latest } = setup();
		fireEvent.pointerDown(area(), { pointerId: 1, button: 2, clientX: 10, clientY: 20 });
		fireEvent.pointerUp(area(), { pointerId: 1 });
		expect(latest.value).toBeNull();
		fireEvent.pointerDown(area(), { pointerId: 1, button: 0, clientX: 10, clientY: 20 });
		draw([[200, 100], [220, 100]], 2);
		expect(latest.value).toBeNull();
		fireEvent.pointerUp(area(), { pointerId: 1 });
		expect(latest.value).toMatchObject({ strokes: [[{ x: 0, y: 0 }]] });
	});

	it("undoes the last line and clears, and keeps the focus", async () => {
		const { latest } = setup({ defaultValue: DRAWN });
		const undo = screen.getByRole("button", { name: "Undo line" });
		await userEvent.click(undo);
		expect(latest.value).toMatchObject({ strokes: [DRAWN.strokes[0]] });
		await userEvent.click(undo);
		expect(latest.value).toBeNull();
		expect(undo).toHaveFocus();
		expect(undo).toHaveAttribute("aria-disabled", "true");
		draw([[10, 20], [160, 80]]);
		await userEvent.click(screen.getByRole("button", { name: "Clear" }));
		expect(latest.value).toBeNull();
	});

	it.each(["Undo line", "Clear"])("keeps the drawing area and the focus when %s empties it", async (name) => {
		setup({ defaultMethod: "type", defaultValue: { ...DRAWN, strokes: DRAWN.strokes.slice(0, 1) } });
		const button = screen.getByRole("button", { name });
		button.focus();
		await userEvent.keyboard("{Enter}");
		expect(screen.getByRole("radio", { name: "Draw" })).toBeChecked();
		expect(button).toHaveFocus();
		expect(button).toHaveAttribute("aria-disabled", "true");
		await userEvent.keyboard("{Enter}");
		expect(button).toHaveFocus();
	});

	it("can be signed with the keyboard alone", async () => {
		const user = userEvent.setup();
		const { latest } = setup({ signedFor: 12 });
		await user.tab();
		await user.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "Type" })).toBeChecked();
		await user.tab();
		await user.keyboard("Ana Li");
		expect(latest.value).toEqual({ type: "typed", text: "Ana Li", signedFor: 12 });
		await user.clear(screen.getByRole("textbox", { name: "Full name" }));
		expect(latest.value).toBeNull();
		expect(screen.getByRole("textbox", { name: "Full name" })).toBeInTheDocument();
	});

	it("asks to sign again when what was signed changes, and not when it changes back", () => {
		const { latest, update } = setup({ signedFor: 100 });
		draw([[10, 20], [160, 80]]);
		expect(latest.value).toMatchObject({ signedFor: 100 });
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
		update({ signedFor: 120 });
		expect(screen.getByRole("status")).toHaveTextContent("Please sign again");
		expect(screen.getByRole("button", { name: "Sign again" })).toBeInTheDocument();
		update({ signedFor: 100 });
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
		update({ signedFor: 120 });
		draw([[10, 20], [60, 80]]);
		// A new signature, not one more line on the old one.
		expect(latest.value).toMatchObject({ signedFor: 120 });
		expect(latest.value).toHaveProperty("strokes.length", 1);
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
	});

	it("does not renew an old signature by undo or by one more letter", async () => {
		const { latest, update } = setup({ defaultValue: { ...DRAWN, signedFor: 1 }, signedFor: 2 });
		await userEvent.click(screen.getByRole("button", { name: "Undo line" }));
		expect(latest.value).toMatchObject({ signedFor: 1 });
		await userEvent.click(screen.getByRole("radio", { name: "Type" }));
		await userEvent.type(screen.getByRole("textbox"), "Ana");
		update({ signedFor: 3 });
		expect(screen.getByRole("textbox")).toHaveAttribute("readonly");
		await userEvent.click(screen.getByRole("button", { name: "Sign again" }));
		expect(screen.getByRole("textbox")).toHaveFocus();
		await userEvent.keyboard("Bo");
		expect(latest.value).toEqual({ type: "typed", text: "Bo", signedFor: 3 });
	});

	it("stops a form without a signature, or with one for something else", async () => {
		const form = (total: number) => (
			<form aria-label="f">
				<SignaturePad name="signature" required signedFor={total} />
			</form>
		);
		const { rerender } = render(form(1));
		const element = screen.getByRole<HTMLFormElement>("form");
		let valid = true;
		act(() => {
			valid = element.reportValidity();
		});
		expect(valid).toBe(false);
		expect(screen.getByRole("status")).toHaveTextContent("Please sign.");
		draw([[10, 20], [160, 80]]);
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
		expect(element.checkValidity()).toBe(true);
		expect(JSON.parse(String(new FormData(element).get("signature")))).toMatchObject({ type: "drawn", signedFor: 1 });
		rerender(form(2));
		expect(element.checkValidity()).toBe(false);
	});

	it("goes back to its default with the form", async () => {
		render(
			<form aria-label="f">
				<SignaturePad name="signature" />
			</form>,
		);
		await userEvent.click(screen.getByRole("radio", { name: "Type" }));
		await userEvent.type(screen.getByRole("textbox"), "Ana");
		const element = screen.getByRole<HTMLFormElement>("form");
		act(() => element.reset());
		expect(screen.getByRole("radio", { name: "Draw" })).toBeChecked();
		expect(new FormData(element).get("signature")).toBe("");
	});

	it("describes itself by its error", () => {
		render(<SignaturePad aria-label="Client" error="Sign inside the box" />);
		expect(screen.getByRole("group", { name: "Client" })).toHaveAccessibleDescription("Sign inside the box");
	});

	it.each(["readOnly", "disabled"] as const)("cannot be changed when %s", (lock) => {
		const { latest } = setup({ [lock]: true, defaultValue: DRAWN });
		draw([[10, 20], [160, 80]]);
		expect(latest.value).toBeNull();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
		expect(area()).not.toHaveClass("touch-none");
	});

	it("follows a controlled value, and null is not signed", () => {
		const { rerender } = render(<SignaturePad value={DRAWN} />);
		expect(area().querySelectorAll("path")).toHaveLength(2);
		rerender(<SignaturePad value={null} />);
		expect(area().querySelectorAll("path")).toHaveLength(0);
		draw([[10, 20], [160, 80]]);
		expect(area().querySelectorAll("path")).toHaveLength(0);
	});
});

describe("signature files", () => {
	it("makes an SVG with curves and dots", () => {
		const svg = signatureToSvg(DRAWN);
		expect(svg).toContain('viewBox="0 0 600 240"');
		expect(svg).toContain('d="M10 10Q50 60 70 35L90 10M200 100L200 100"');
		expect(svg).toContain('stroke="currentColor"');
	});

	it("keeps a typed name from becoming markup", () => {
		const svg = signatureToSvg({ type: "typed", text: '<b>"A&\u0001' }, { color: '"/><script>' });
		expect(svg).toContain("&lt;b&gt;&quot;A&amp;</text>");
		expect(svg).not.toContain("<script>");
		expect(new DOMParser().parseFromString(svg, "image/svg+xml").querySelector("parsererror")).toBeNull();
	});

	/**
	 * Letter size in the picture of a typed name.
	 * @returns The size, in a picture 600 wide
	 */
	const letterSize = (text: string) =>
		Number(/font-size="([\d.]+)"/.exec(signatureToSvg({ type: "typed", text }))?.[1]);

	it.each(["山田太郎左衛門之介長政公", "スーパーマーケットー", "ＡＬＥＸＡＮＤＲＡ", "남궁민수제갈공명선우"])(
		"fits the full-width name %s",
		(text) => {
			// Each letter is as wide as the letter size.
			expect(letterSize(text) * text.length).toBeLessThanOrEqual(600);
		},
	);

	it("keeps the size of a common name, and makes room for capitals", () => {
		expect(letterSize("Ana Li")).toBe(80);
		// Capitals of a serif letter are about 0.72 as wide as the letter size.
		expect(letterSize("MARGARET MONTGOMERY") * 19 * 0.72).toBeLessThanOrEqual(600);
	});

	it("keeps words apart and leaves out what XML refuses", () => {
		const svg = signatureToSvg({ type: "typed", text: "Ana\tMaria\r\nLi\uFFFE\uFFFF" });
		expect(svg).toContain(">Ana Maria Li</text>");
	});

	it("rejects when the browser has no canvas", async () => {
		vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
		await expect(signatureToPng(DRAWN)).rejects.toThrow("cannot draw");
	});

	it("knows a signature for something else", () => {
		expect(isSignatureStale(null, 1)).toBe(false);
		expect(isSignatureStale(DRAWN, undefined)).toBe(false);
		expect(isSignatureStale(DRAWN, 1)).toBe(true);
		expect(isSignatureStale({ ...DRAWN, signedFor: 1 }, 1)).toBe(false);
	});
});
