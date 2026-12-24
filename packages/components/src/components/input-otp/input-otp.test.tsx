// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { createRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	InputOTP,
	InputOTPGroup,
	type InputOTPProps,
	InputOTPSeparator,
	InputOTPSlot,
} from "./input-otp.js";

const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Code" });
const slots = () => screen.getAllByTestId("slot").map((slot) => slot.textContent);

/**
 * A four-slot code input.
 * @returns The test component.
 */
function Code(props: Omit<InputOTPProps, "maxLength" | "children" | "render">) {
	return (
		<InputOTP aria-label="Code" {...props} maxLength={4}>
			<InputOTPGroup>
				<InputOTPSlot index={0} data-testid="slot" />
				<InputOTPSlot index={1} data-testid="slot" />
			</InputOTPGroup>
			<InputOTPSeparator />
			<InputOTPGroup>
				<InputOTPSlot index={2} data-testid="slot" />
				<InputOTPSlot index={3} data-testid="slot" />
			</InputOTPGroup>
		</InputOTP>
	);
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("InputOTP", () => {
	// First, because React logs this error only once per run.
	it("logs no error for a default value", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		render(<Code defaultValue="12" />);
		expect(error).not.toHaveBeenCalled();
	});

	it("shows each typed character in its slot and reports the code", async () => {
		const onChange = vi.fn();
		const onComplete = vi.fn();
		render(<Code onChange={onChange} onComplete={onComplete} />);
		expect(slots()).toEqual(["", "", "", ""]);
		expect(screen.getByRole("separator")).toBeInTheDocument();
		await userEvent.type(input(), "123");
		expect(slots()).toEqual(["1", "2", "3", ""]);
		expect(onChange).toHaveBeenLastCalledWith("123");
		expect(onComplete).not.toHaveBeenCalled();
		await userEvent.keyboard("4");
		expect(onComplete).toHaveBeenCalledWith("1234");
	});

	it("removes the last character on Backspace", async () => {
		render(<Code defaultValue="12" />);
		await userEvent.type(input(), "{Backspace}");
		expect(slots()).toEqual(["1", "", "", ""]);
	});

	it("marks the active slot, also in high contrast mode", async () => {
		render(<Code defaultValue="1" />);
		await userEvent.click(input());
		expect(screen.getAllByTestId("slot")[1]).toHaveClass("ring-2", "forced-colors:[outline:2px_solid_CanvasText]");
		expect(input()).toHaveClass("forced-color-adjust-none");
	});

	it("refuses characters outside the pattern, and typing while disabled", async () => {
		const { rerender } = render(<Code pattern={REGEXP_ONLY_DIGITS} />);
		await userEvent.type(input(), "a1");
		expect(slots()).toEqual(["1", "", "", ""]);
		rerender(<Code disabled />);
		await userEvent.type(input(), "2");
		expect(slots()).toEqual(["1", "", "", ""]);
	});

	it("follows a controlled value", async () => {
		/**
		 * Owns the code and can clear it.
		 * @returns The test component.
		 */
		function Owner() {
			const [code, setCode] = useState("");
			return (
				<>
					<Code value={code} onChange={setCode} />
					<button onClick={() => setCode("")}>Clear</button>
				</>
			);
		}
		render(<Owner />);
		await userEvent.type(input(), "12");
		expect(slots()).toEqual(["1", "2", "", ""]);
		await userEvent.click(screen.getByRole("button", { name: "Clear" }));
		expect(slots()).toEqual(["", "", "", ""]);
	});

	it("goes back to its default when the form is reset", async () => {
		const onChange = vi.fn();
		render(
			<form data-testid="form">
				<Code name="code" defaultValue="12" onChange={onChange} />
			</form>,
		);
		await userEvent.type(input(), "34");
		expect(slots()).toEqual(["1", "2", "3", "4"]);
		onChange.mockClear();
		const form = screen.getByTestId<HTMLFormElement>("form");
		act(() => form.reset());
		expect(slots()).toEqual(["1", "2", "", ""]);
		expect(new FormData(form).get("code")).toBe("12");
		expect(onChange).not.toHaveBeenCalled();
	});

	it("shows the placeholder until something is typed", async () => {
		render(<Code placeholder="0000" />);
		expect(slots()).toEqual(["0", "0", "0", "0"]);
		await userEvent.type(input(), "1");
		expect(slots()).toEqual(["1", "", "", ""]);
	});

	it("reads left to right inside a right-to-left page", () => {
		const { container } = render(
			<div dir="rtl">
				<Code defaultValue="12" />
			</div>,
		);
		expect(container.querySelector("[data-input-otp-container]")).toHaveClass("[direction:ltr]");
	});

	it("hands its input to the caller's ref", () => {
		const ref = createRef<HTMLInputElement>();
		render(
			<InputOTP ref={ref} aria-label="Code" maxLength={1}>
				<InputOTPSlot index={0} />
			</InputOTP>,
		);
		expect(ref.current).toBe(input());
	});
});
