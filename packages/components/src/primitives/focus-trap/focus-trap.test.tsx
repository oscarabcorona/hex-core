import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { createPortal } from "react-dom";
import { describe, expect, it } from "vitest";
import { FocusTrap, type FocusTrapProps } from "./focus-trap.js";

/**
 * Page around the component under test.
 * @returns The test tree.
 */
function Harness({ children, ...props }: FocusTrapProps) {
	const [open, setOpen] = React.useState(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				Open
			</button>
			{open && (
				<FocusTrap data-testid="trap" {...props}>
					{children}
					<button type="button" onClick={() => setOpen(false)}>
						Close
					</button>
				</FocusTrap>
			)}
			<button type="button">After</button>
		</>
	);
}

const button = (name: string) => screen.getByRole("button", { name });

describe("FocusTrap", () => {
	it("focuses the first tab stop, wraps both ways, and returns focus", async () => {
		const user = userEvent.setup();
		render(
			<Harness>
				<button type="button">One</button>
			</Harness>,
		);
		await user.click(button("Open"));
		expect(button("One")).toHaveFocus();
		await user.tab();
		expect(button("Close")).toHaveFocus();
		await user.tab();
		expect(button("One")).toHaveFocus();
		await user.tab({ shift: true });
		expect(button("Close")).toHaveFocus();
		await user.keyboard("{Enter}");
		expect(button("Open")).toHaveFocus();
	});

	it("returns focus to the opener when a child uses autoFocus", async () => {
		const user = userEvent.setup();
		render(
			<Harness>
				<button type="button">One</button>
				<input aria-label="Name" autoFocus />
			</Harness>,
		);
		await user.click(button("Open"));
		expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
		await user.click(button("Close"));
		expect(button("Open")).toHaveFocus();
	});

	it("honors initialFocus and returnFocus={false}", async () => {
		const user = userEvent.setup();
		const ref = React.createRef<HTMLButtonElement>();
		render(
			<Harness initialFocus={ref} returnFocus={false}>
				<button type="button">One</button>
				<button type="button" ref={ref}>
					Two
				</button>
			</Harness>,
		);
		await user.click(button("Open"));
		expect(button("Two")).toHaveFocus();
		await user.click(button("Close"));
		expect(button("Open")).not.toHaveFocus();
	});

	it("holds focus on the container when nothing inside is focusable", async () => {
		const user = userEvent.setup();
		render(
			<>
				<FocusTrap data-testid="trap">Working</FocusTrap>
				<button type="button">After</button>
			</>,
		);
		expect(screen.getByTestId("trap")).toHaveFocus();
		await user.tab();
		expect(screen.getByTestId("trap")).toHaveFocus();
	});

	it("pulls back focus that is moved outside", () => {
		render(
			<>
				<FocusTrap>
					<button type="button">One</button>
				</FocusTrap>
				<button type="button">After</button>
			</>,
		);
		act(() => button("After").focus());
		expect(button("One")).toHaveFocus();
	});

	it("counts added children and recovers when the focused child is removed", async () => {
		const user = userEvent.setup();
		const tree = (names: string[]) => (
			<FocusTrap data-testid="trap">
				{names.map((name) => (
					<button type="button" key={name}>
						{name}
					</button>
				))}
			</FocusTrap>
		);
		const { rerender } = render(tree(["One"]));
		rerender(tree(["One", "Two"]));
		await user.tab({ shift: true });
		expect(button("Two")).toHaveFocus();
		rerender(tree(["One"]));
		await waitFor(() => expect(screen.getByTestId("trap")).toHaveFocus());
		await user.tab();
		expect(button("One")).toHaveFocus();
	});

	it("skips disabled, hidden, negative-tabindex and unchecked radio stops", async () => {
		const user = userEvent.setup();
		render(
			<FocusTrap>
				<button type="button" disabled>
					Off
				</button>
				<div hidden>
					<button type="button">Hidden</button>
				</div>
				<button type="button" tabIndex={-1}>
					Skipped
				</button>
				<button type="button">One</button>
				<input type="radio" name="size" aria-label="Small" defaultChecked />
				<input type="radio" name="size" aria-label="Large" />
			</FocusTrap>,
		);
		expect(button("One")).toHaveFocus();
		await user.tab({ shift: true });
		expect(screen.getByRole("radio", { name: "Small" })).toHaveFocus();
		await user.tab();
		expect(button("One")).toHaveFocus();
	});

	it("enforces only the innermost trap, then hands back to the outer one", async () => {
		const user = userEvent.setup();
		const tree = (inner: boolean) => (
			<FocusTrap>
				<button type="button">Outer</button>
				<FocusTrap active={inner}>
					<button type="button">Inner</button>
				</FocusTrap>
			</FocusTrap>
		);
		const { rerender } = render(tree(true));
		expect(button("Inner")).toHaveFocus();
		await user.tab();
		expect(button("Inner")).toHaveFocus();
		rerender(tree(false));
		expect(button("Outer")).toHaveFocus();
		await user.tab();
		expect(button("Inner")).toHaveFocus();
		await user.tab();
		expect(button("Outer")).toHaveFocus();
	});

	it("lets focus move into content a child portals out", () => {
		render(
			<FocusTrap>
				<button type="button">One</button>
				{createPortal(<button type="button">Menu item</button>, document.body)}
			</FocusTrap>,
		);
		act(() => button("Menu item").focus());
		expect(button("Menu item")).toHaveFocus();
	});

	it("does nothing while inactive", async () => {
		const user = userEvent.setup();
		render(
			<>
				<FocusTrap active={false}>
					<button type="button">One</button>
				</FocusTrap>
				<button type="button">After</button>
			</>,
		);
		expect(document.body).toHaveFocus();
		await user.tab();
		await user.tab();
		expect(button("After")).toHaveFocus();
	});

	it("survives StrictMode and forwards ref and className", async () => {
		const user = userEvent.setup();
		const ref = React.createRef<HTMLDivElement>();
		render(
			<React.StrictMode>
				<Harness ref={ref} className="extra">
					<button type="button">One</button>
				</Harness>
			</React.StrictMode>,
		);
		await user.click(button("Open"));
		expect(ref.current).toHaveClass("extra");
		expect(ref.current).toContainElement(button("One"));
		await user.click(button("Close"));
		expect(button("Open")).toHaveFocus();
	});

	it("keeps focus on an autoFocus child in StrictMode", async () => {
		const user = userEvent.setup();
		render(
			<React.StrictMode>
				<Harness>
					<button type="button">One</button>
					<input aria-label="Name" autoFocus />
				</Harness>
			</React.StrictMode>,
		);
		await user.click(button("Open"));
		expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
		await user.click(button("Close"));
		expect(button("Open")).toHaveFocus();
	});

	it("starts at the first stop again after being turned off and on", () => {
		const tree = (active: boolean) => (
			<FocusTrap active={active}>
				<button type="button">One</button>
				<button type="button">Two</button>
			</FocusTrap>
		);
		const { rerender } = render(tree(true));
		act(() => button("Two").focus());
		rerender(tree(false));
		expect(document.body).toHaveFocus();
		rerender(tree(true));
		expect(button("One")).toHaveFocus();
	});

	it("treats a radio group with no choice as one stop at the edge", () => {
		render(
			<FocusTrap>
				<button type="button">One</button>
				<input type="radio" name="size" aria-label="Small" />
				<input type="radio" name="size" aria-label="Large" />
			</FocusTrap>,
		);
		act(() => screen.getByRole("radio", { name: "Small" }).focus());
		// The browser would leave the group here, so the trap has to act first.
		expect(fireEvent.keyDown(document.activeElement ?? document, { key: "Tab" })).toBe(false);
		expect(button("One")).toHaveFocus();
	});
});
