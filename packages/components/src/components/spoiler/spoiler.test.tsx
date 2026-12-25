import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Spoiler } from "./spoiler.js";

let height = 0;

/**
 * Give elements a position from their `data-bottom` attribute, since the test
 * DOM has no layout.
 */
beforeEach(() => {
	height = 400;
	vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(() => height);
	vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
		this: HTMLElement,
	) {
		return new DOMRect(0, 0, 100, Number(this.dataset.bottom ?? 0));
	});
});
afterEach(() => vi.restoreAllMocks());

const LINKS = (
	<>
		<a href="#a" data-bottom="20">
			Visible link
		</a>
		<a href="#b" data-bottom="300">
			Hidden link
		</a>
	</>
);

describe("Spoiler", () => {
	it("toggles, and points at the content it controls", async () => {
		const onOpenChange = vi.fn();
		render(<Spoiler onOpenChange={onOpenChange}>Long text</Spoiler>);
		const button = screen.getByRole("button", { name: "Show more" });
		expect(button).toHaveAttribute("aria-expanded", "false");
		const content = document.getElementById(button.getAttribute("aria-controls") ?? "");
		expect(content).toHaveTextContent("Long text");
		expect(content).toHaveStyle({ maxHeight: "160px" });
		await userEvent.click(button);
		expect(onOpenChange).toHaveBeenLastCalledWith(true);
		expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute("aria-expanded", "true");
		expect(content).toHaveStyle({ maxHeight: "400px" });
		await userEvent.keyboard("{Enter}");
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
	});

	it("has no button when the content fits", () => {
		height = 160;
		render(<Spoiler maxHeight={160}>{LINKS}</Spoiler>);
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("removes only the cut-off controls from the tab order, until opened", async () => {
		render(<Spoiler>{LINKS}</Spoiler>);
		const visible = screen.getByText("Visible link");
		const hidden = screen.getByText("Hidden link");
		expect(visible).not.toHaveAttribute("inert");
		expect(hidden).toHaveAttribute("inert");
		await userEvent.click(screen.getByRole("button"));
		expect(hidden).not.toHaveAttribute("inert");
		await userEvent.click(screen.getByRole("button"));
		expect(hidden).toHaveAttribute("inert");
	});

	it("covers controls added while collapsed, and leaves the author's inert alone", async () => {
		const view = (extra: boolean) => (
			<Spoiler>
				<div ref={(node) => node?.setAttribute("inert", "")} tabIndex={0} data-bottom="300">
					Own
				</div>
				{extra ? <button type="button" data-bottom="300">Late</button> : null}
			</Spoiler>
		);
		const { rerender } = render(view(false));
		await act(async () => rerender(view(true)));
		await vi.waitFor(() => expect(screen.getByText("Late")).toHaveAttribute("inert"));
		await userEvent.click(screen.getByRole("button", { name: "Show more" }));
		expect(screen.getByText("Late")).not.toHaveAttribute("inert");
		expect(screen.getByText("Own")).toHaveAttribute("inert");
	});

	it("stays closed when controlled and not updated", async () => {
		const onOpenChange = vi.fn();
		render(
			<Spoiler open={false} onOpenChange={onOpenChange}>
				x
			</Spoiler>,
		);
		await userEvent.click(screen.getByRole("button"));
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "false");
	});

	it("starts open with defaultOpen, and forwards ref, labels and className", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<Spoiler defaultOpen hideLabel="Fold" ref={ref} className="custom">
				x
			</Spoiler>,
		);
		expect(screen.getByRole("button", { name: "Fold" })).toBeInTheDocument();
		expect(ref.current).toHaveClass("custom");
	});
});

describe("collapsing", () => {
	afterEach(() => {
		Reflect.deleteProperty(HTMLElement.prototype, "getAnimations");
	});

	it("brings the button back into view, once the height has settled", async () => {
		const scroll = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
		let finish = (): void => {};
		const finished = new Promise<void>((resolve) => {
			finish = resolve;
		});
		Object.defineProperty(HTMLElement.prototype, "getAnimations", {
			configurable: true,
			value: () => [{ finished }],
		});
		render(<Spoiler defaultOpen>x</Spoiler>);
		await userEvent.click(screen.getByRole("button", { name: "Show less" }));
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 50));
		});
		expect(scroll).not.toHaveBeenCalled();
		finish();
		await vi.waitFor(() => expect(scroll).toHaveBeenCalledOnce());
		expect(scroll.mock.contexts[0]).toBe(screen.getByRole("button", { name: "Show more" }));
	});

	it("does not scroll when the parent collapses it", async () => {
		const scroll = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
		const { rerender } = render(<Spoiler open>x</Spoiler>);
		rerender(<Spoiler open={false}>x</Spoiler>);
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 50));
		});
		expect(scroll).not.toHaveBeenCalled();
	});
});
