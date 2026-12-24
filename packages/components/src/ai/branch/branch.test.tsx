import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Branch } from "./branch.js";

describe("Branch — chip", () => {
	it("renders 'N of M' for the active branch", () => {
		render(
			<Branch current={1} total={3}>
				<p>Body</p>
			</Branch>,
		);
		expect(screen.getByText("2 of 3")).toBeInTheDocument();
	});

	it("renders the body once (only the active branch)", () => {
		render(
			<Branch current={0} total={2} onCurrentChange={() => undefined}>
				<p data-testid="body">Active</p>
			</Branch>,
		);
		expect(screen.getAllByTestId("body")).toHaveLength(1);
	});

	it("labels the navigator landmark", () => {
		render(
			<Branch current={0} total={2} aria-label="Alt responses">
				<p>Body</p>
			</Branch>,
		);
		expect(screen.getByRole("group", { name: "Alt responses" })).toBeInTheDocument();
	});

	it("renders nothing when total === 0 (no nonsensical '1 of 0' chip)", () => {
		const { container } = render(
			<Branch current={0} total={0}>
				<p>Body</p>
			</Branch>,
		);
		expect(container.firstChild).toBeNull();
	});

	it("does not emit aria-atomic on read-only mount (mirrors aria-live gating)", () => {
		render(
			<Branch current={0} total={2}>
				<p>Body</p>
			</Branch>,
		);
		const chip = screen.getByText("1 of 2");
		expect(chip.getAttribute("aria-atomic")).toBeNull();
		expect(chip.getAttribute("aria-live")).toBeNull();
	});

	it("emits aria-atomic + aria-live on interactive mount", () => {
		render(
			<Branch current={0} total={2} onCurrentChange={() => undefined}>
				<p>Body</p>
			</Branch>,
		);
		const chip = screen.getByText("1 of 2");
		expect(chip.getAttribute("aria-atomic")).toBe("true");
		expect(chip.getAttribute("aria-live")).toBe("polite");
	});
});

describe("Branch — controls", () => {
	it("disables prev at first branch and next at last", () => {
		const noop = () => undefined;
		const { rerender } = render(
			<Branch current={0} total={3} onCurrentChange={noop}>
				<p>Body</p>
			</Branch>,
		);
		expect(screen.getByRole("button", { name: /previous response/i })).toHaveAttribute("aria-disabled", "true");
		expect(screen.getByRole("button", { name: /next response/i })).not.toHaveAttribute("aria-disabled");

		rerender(
			<Branch current={2} total={3} onCurrentChange={noop}>
				<p>Body</p>
			</Branch>,
		);
		expect(screen.getByRole("button", { name: /previous response/i })).not.toHaveAttribute("aria-disabled");
		expect(screen.getByRole("button", { name: /next response/i })).toHaveAttribute("aria-disabled", "true");
	});

	it("disables both controls when onCurrentChange is omitted (read-only)", () => {
		render(
			<Branch current={0} total={3}>
				<p>Body</p>
			</Branch>,
		);
		expect(screen.getByRole("button", { name: /previous response/i })).toBeDisabled();
		expect(screen.getByRole("button", { name: /next response/i })).toBeDisabled();
	});

	it("calls onCurrentChange with the next index on click", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(
			<Branch current={1} total={3} onCurrentChange={onChange}>
				<p>Body</p>
			</Branch>,
		);
		await user.click(screen.getByRole("button", { name: /next response/i }));
		expect(onChange).toHaveBeenCalledWith(2);
		await user.click(screen.getByRole("button", { name: /previous response/i }));
		expect(onChange).toHaveBeenLastCalledWith(0);
	});

	it("steps via ArrowLeft / ArrowRight when focused inside the group", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(
			<Branch current={1} total={3} onCurrentChange={onChange}>
				<p>Body</p>
			</Branch>,
		);
		const group = screen.getByRole("group");
		group.focus();
		// the test DOM doesn't focus the div, so dispatch via the inner button instead.
		const next = screen.getByRole("button", { name: /next response/i });
		next.focus();
		await user.keyboard("{ArrowRight}");
		expect(onChange).toHaveBeenLastCalledWith(2);
		await user.keyboard("{ArrowLeft}");
		expect(onChange).toHaveBeenLastCalledWith(0);
	});

	it("does not invoke onCurrentChange when ArrowLeft/Right are pressed at boundaries", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(
			<Branch current={0} total={2} onCurrentChange={onChange}>
				<p>Body</p>
			</Branch>,
		);
		screen.getByRole("button", { name: /next response/i }).focus();
		await user.keyboard("{ArrowLeft}");
		expect(onChange).not.toHaveBeenCalled();
	});
});

/** Branch that owns its index. */
function Stateful({ start = 1, children }: { start?: number; children?: React.ReactNode }) {
	const [current, setCurrent] = React.useState(start);
	return (
		<Branch current={current} total={3} onCurrentChange={setCurrent}>
			{children ?? <p>Body</p>}
		</Branch>
	);
}

describe("Branch: keyboard", () => {
	it("keeps focus on the button at the last branch, so the arrows still work", async () => {
		const user = userEvent.setup();
		render(<Stateful />);
		const next = screen.getByRole("button", { name: "Next response" });
		next.focus();
		await user.keyboard("{Enter}");
		expect(screen.getByText("3 of 3")).toBeInTheDocument();
		expect(next).toBeEnabled();
		await user.keyboard("{Enter}");
		expect(screen.getByText("3 of 3")).toBeInTheDocument();
		await user.keyboard("{ArrowLeft}");
		expect(screen.getByText("2 of 3")).toBeInTheDocument();
	});

	it.each([
		["a textarea", <textarea key="t" data-testid="field" />],
		["an input", <input key="i" data-testid="field" />],
		["a select", <select key="s" data-testid="field" />],
		[
			"editable content",
			<div key="c" contentEditable suppressContentEditableWarning>
				<b data-testid="field">text</b>
			</div>,
		],
	])("leaves the arrows to %s", (_name, field) => {
		render(<Stateful>{field}</Stateful>);
		// fireEvent returns false when the default action was prevented.
		expect(fireEvent.keyDown(screen.getByTestId("field"), { key: "ArrowLeft" })).toBe(true);
		expect(screen.getByText("2 of 3")).toBeInTheDocument();
	});

	it.each(["altKey", "ctrlKey", "metaKey", "shiftKey"])("ignores arrows with %s", (modifier) => {
		render(<Stateful />);
		const button = screen.getByRole("button", { name: "Next response" });
		expect(fireEvent.keyDown(button, { key: "ArrowLeft", [modifier]: true })).toBe(true);
		expect(screen.getByText("2 of 3")).toBeInTheDocument();
	});

	it("ignores arrows that a widget inside it already handled", () => {
		render(
			<Stateful>
				<button type="button" onKeyDown={(event) => event.preventDefault()}>
					Tab
				</button>
			</Stateful>,
		);
		fireEvent.keyDown(screen.getByRole("button", { name: "Tab" }), { key: "ArrowRight" });
		expect(screen.getByText("2 of 3")).toBeInTheDocument();
	});

	it("follows the reading direction", () => {
		const { container } = render(
			<div style={{ direction: "rtl" }}>
				<Stateful />
			</div>,
		);
		fireEvent.keyDown(screen.getByRole("button", { name: "Next response" }), { key: "ArrowLeft" });
		expect(screen.getByText("3 of 3")).toBeInTheDocument();
		for (const icon of container.querySelectorAll("svg")) expect(icon).toHaveClass("rtl:rotate-180");
	});
});

describe("Branch: scroll areas", () => {
	/**
	 * A focusable box around a wide line, with the sizes that the test DOM does not compute.
	 * @returns The box
	 */
	function renderBox(scrollWidth: number, overflowX: "auto" | "scroll" | "hidden") {
		render(
			<Stateful>
				<div tabIndex={0} data-testid="box" style={{ overflowX }}>
					<code data-testid="line">long line</code>
				</div>
			</Stateful>,
		);
		const box = screen.getByTestId("box");
		Object.defineProperty(box, "clientWidth", { value: 500 });
		Object.defineProperty(box, "scrollWidth", { value: scrollWidth });
		return box;
	}

	it.each(["auto", "scroll"] as const)("leaves the arrows to a box that scrolls sideways (%s)", (overflowX) => {
		const box = renderBox(5000, overflowX);
		expect(fireEvent.keyDown(box, { key: "ArrowRight" })).toBe(true);
		expect(fireEvent.keyDown(screen.getByTestId("line"), { key: "ArrowRight" })).toBe(true);
		expect(screen.getByText("2 of 3")).toBeInTheDocument();
	});

	it.each([
		["everything fits", 500, "auto"],
		["the rest is cut off", 5000, "hidden"],
	] as const)("steps from a box where %s", (_name, scrollWidth, overflowX) => {
		fireEvent.keyDown(renderBox(scrollWidth, overflowX), { key: "ArrowRight" });
		expect(screen.getByText("3 of 3")).toBeInTheDocument();
	});
});
