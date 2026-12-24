import { act, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoadingOverlay } from "./loading-overlay.js";

const field = <input aria-label="Name" />;
const content = () => screen.getByLabelText("Name").parentElement;
const cover = (container: HTMLElement) => container.querySelector("[data-loading-overlay]");

afterEach(() => vi.useRealTimers());

describe("LoadingOverlay", () => {
	it("covers the content, marks it busy and inert, and announces the label", () => {
		const { container, rerender } = render(
			<LoadingOverlay loading={false} label="Saving">
				{field}
			</LoadingOverlay>,
		);
		expect(content()).toHaveAttribute("aria-busy", "false");
		expect(content()).not.toHaveAttribute("inert");
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
		expect(cover(container)).toBeNull();

		rerender(
			<LoadingOverlay loading label="Saving">
				{field}
			</LoadingOverlay>,
		);
		expect(content()).toHaveAttribute("aria-busy", "true");
		expect(content()).toHaveAttribute("inert");
		expect(screen.getByRole("status")).toHaveTextContent("Saving");
		expect(content()).not.toContainElement(screen.getByRole("status"));
		expect(cover(container)).not.toBeNull();
	});

	it("sets inert on the element, since React 18 ignores a boolean prop", () => {
		const toggle = vi.spyOn(Element.prototype, "toggleAttribute");
		const { rerender } = render(<LoadingOverlay loading>{field}</LoadingOverlay>);
		expect(toggle).toHaveBeenLastCalledWith("inert", true);
		rerender(<LoadingOverlay loading={false}>{field}</LoadingOverlay>);
		expect(toggle).toHaveBeenLastCalledWith("inert", false);
		expect(content()).not.toHaveAttribute("inert");
		toggle.mockRestore();
	});

	it("waits for the delay, and never shows for a shorter load", () => {
		vi.useFakeTimers();
		const { container, rerender } = render(
			<LoadingOverlay loading delay={300}>
				{field}
			</LoadingOverlay>,
		);
		expect(content()).toHaveAttribute("aria-busy", "true");
		act(() => {
			vi.advanceTimersByTime(299);
		});
		expect(cover(container)).toBeNull();
		expect(content()).not.toHaveAttribute("inert");
		rerender(
			<LoadingOverlay loading={false} delay={300}>
				{field}
			</LoadingOverlay>,
		);
		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(cover(container)).toBeNull();

		rerender(
			<LoadingOverlay loading delay={300}>
				{field}
			</LoadingOverlay>,
		);
		expect(cover(container)).toBeNull();
		act(() => {
			vi.advanceTimersByTime(300);
		});
		expect(cover(container)).not.toBeNull();
	});

	it("gives focus back to the field that lost it", () => {
		const { rerender } = render(<LoadingOverlay loading={false}>{field}</LoadingOverlay>);
		const input = screen.getByLabelText("Name");
		act(() => input.focus());
		rerender(<LoadingOverlay loading>{field}</LoadingOverlay>);
		// Browsers blur inert content; happy-dom does not.
		act(() => input.blur());
		rerender(<LoadingOverlay loading={false}>{field}</LoadingOverlay>);
		expect(input).toHaveFocus();
	});

	it("does not take focus back from elsewhere", () => {
		const tree = (loading: boolean) => (
			<>
				<button type="button">Other</button>
				<LoadingOverlay loading={loading}>{field}</LoadingOverlay>
			</>
		);
		const { rerender } = render(tree(false));
		act(() => screen.getByLabelText("Name").focus());
		rerender(tree(true));
		act(() => screen.getByRole("button").focus());
		rerender(tree(false));
		expect(screen.getByRole("button")).toHaveFocus();
	});

	it("keeps the content's state and accepts a custom indicator, ref and className", () => {
		const ref = React.createRef<HTMLDivElement>();
		const { rerender } = render(
			<LoadingOverlay loading={false} ref={ref} className="extra">
				<input aria-label="Name" defaultValue="Ada" />
			</LoadingOverlay>,
		);
		const input = screen.getByLabelText("Name");
		rerender(
			<LoadingOverlay loading ref={ref} className="extra" indicator={<b>Wait</b>}>
				<input aria-label="Name" defaultValue="Ada" />
			</LoadingOverlay>,
		);
		expect(screen.getByLabelText("Name")).toBe(input);
		expect(screen.getByText("Wait")).toBeInTheDocument();
		expect(ref.current).toHaveClass("extra");
	});
});
