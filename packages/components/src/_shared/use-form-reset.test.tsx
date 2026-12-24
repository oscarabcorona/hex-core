// @vitest-environment jsdom

import { render } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { useFormReset } from "./use-form-reset.js";

/** An input wired to the hook. */
function Control({ onReset, form }: { onReset: () => void; form?: string }) {
	const ref = React.useRef<HTMLInputElement>(null);
	useFormReset(ref, onReset);
	return <input ref={ref} form={form} aria-label="control" />;
}

/**
 * Look up a form.
 * @param id - The form id
 * @returns The form; throws when it is missing
 */
function formById(id: string): HTMLFormElement {
	const form = document.getElementById(id);
	if (!(form instanceof HTMLFormElement)) throw new Error(`no form #${id}`);
	return form;
}

describe("useFormReset", () => {
	it("runs once when the owning form resets", () => {
		const onReset = vi.fn();
		render(
			<form id="a">
				<Control onReset={onReset} />
			</form>,
		);
		formById("a").reset();
		expect(onReset).toHaveBeenCalledTimes(1);
	});

	it("does nothing when the reset is cancelled", () => {
		const onReset = vi.fn();
		render(
			<form id="a" onReset={(event) => event.preventDefault()}>
				<Control onReset={onReset} />
			</form>,
		);
		formById("a").reset();
		expect(onReset).not.toHaveBeenCalled();
	});

	it("follows the form attribute, not the surrounding form", () => {
		const onReset = vi.fn();
		render(
			<>
				<form id="inner">
					<Control onReset={onReset} form="owner" />
				</form>
				<form id="owner" />
			</>,
		);
		formById("inner").reset();
		expect(onReset).not.toHaveBeenCalled();
		formById("owner").reset();
		expect(onReset).toHaveBeenCalledTimes(1);
	});

	it("calls the latest callback", () => {
		const first = vi.fn();
		const second = vi.fn();
		const { rerender } = render(
			<form id="a">
				<Control onReset={first} />
			</form>,
		);
		rerender(
			<form id="a">
				<Control onReset={second} />
			</form>,
		);
		formById("a").reset();
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);
	});
});
