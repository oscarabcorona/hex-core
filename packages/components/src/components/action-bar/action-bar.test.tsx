import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "../dropdown-menu/dropdown-menu.js";
import { ActionBar } from "./action-bar.js";

/**
 * Page around the component under test.
 * @returns The test tree.
 */
function Harness({ onAction }: { onAction?: () => void }) {
	const [count, setCount] = React.useState(0);
	return (
		<>
			<button type="button" onClick={() => setCount(count + 1)}>
				Select
			</button>
			<ActionBar count={count} onClear={() => setCount(0)}>
				<button type="button" onClick={onAction}>
					Archive
				</button>
			</ActionBar>
		</>
	);
}

describe("ActionBar", () => {
	it("appears with a count, announces politely, and leaves focus alone", async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const status = screen.getByRole("status");
		expect(screen.queryByRole("group")).not.toBeInTheDocument();
		expect(status).toBeEmptyDOMElement();
		await user.click(screen.getByRole("button", { name: "Select" }));
		expect(screen.getByRole("group", { name: "Bulk actions" })).toHaveTextContent("1 selected");
		expect(screen.getByRole("status")).toBe(status);
		expect(status).toHaveTextContent("1 selected. Bulk actions available.");
		expect(screen.getByRole("button", { name: "Select" })).toHaveFocus();
	});

	it("runs actions and clears, returning focus to where the user came from", async () => {
		const user = userEvent.setup();
		const onAction = vi.fn();
		render(<Harness onAction={onAction} />);
		await user.click(screen.getByRole("button", { name: "Select" }));
		await user.tab();
		await user.keyboard("{Enter}");
		expect(onAction).toHaveBeenCalledOnce();
		await user.tab();
		expect(screen.getByRole("button", { name: "Clear selection" })).toHaveFocus();
		await user.keyboard("{Enter}");
		expect(screen.queryByRole("group")).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Select" })).toHaveFocus();
	});

	it("returns focus after an action from a menu in the bar", async () => {
		const user = userEvent.setup();
		/**
		 * Bar whose action sits in a portaled menu.
		 * @returns The test tree.
		 */
		function MenuHarness() {
			const [count, setCount] = React.useState(0);
			return (
				<>
					<button type="button" onClick={() => setCount(1)}>
						Select
					</button>
					<ActionBar count={count}>
						<DropdownMenu>
							<DropdownMenuTrigger>More</DropdownMenuTrigger>
							<DropdownMenuContent>
								<DropdownMenuItem>Move</DropdownMenuItem>
								<DropdownMenuItem onSelect={() => setCount(0)}>Archive</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</ActionBar>
				</>
			);
		}
		render(<MenuHarness />);
		await user.click(screen.getByRole("button", { name: "Select" }));
		await user.tab();
		await user.keyboard("{Enter}");
		// Close once, so focus comes back into the bar from the menu.
		await user.keyboard("{Escape}{Enter}{ArrowDown}{Enter}");
		expect(screen.queryByRole("group")).not.toBeInTheDocument();
		await waitFor(() => expect(screen.getByRole("button", { name: "Select" })).toHaveFocus());
	});

	it("falls back when the element the user came from is gone", async () => {
		const user = userEvent.setup();
		/**
		 * List whose rows are deleted from the bar.
		 * @returns The test tree.
		 */
		function ListHarness({ withRef }: { withRef: boolean }) {
			const list = React.useRef<HTMLDivElement>(null);
			const [rows, setRows] = React.useState(1);
			return (
				<>
					<div ref={list} tabIndex={-1} aria-label="Files" role="list">
						{rows > 0 && <input type="checkbox" defaultChecked />}
					</div>
					<ActionBar count={rows} onClear={() => setRows(0)} returnFocusRef={withRef ? list : undefined} />
				</>
			);
		}
		const { unmount } = render(<ListHarness withRef />);
		screen.getByRole("checkbox").focus();
		await user.tab();
		await user.keyboard("{Enter}");
		expect(screen.getByRole("list")).toHaveFocus();
		unmount();
		render(<ListHarness withRef={false} />);
		screen.getByRole("checkbox").focus();
		await user.tab();
		await user.keyboard("{Enter}");
		expect(screen.getByRole("status")).toHaveFocus();
	});

	it("clears on Escape from inside only", async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole("button", { name: "Select" }));
		await user.keyboard("{Escape}");
		expect(screen.getByRole("group")).toBeInTheDocument();
		await user.tab();
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("group")).not.toBeInTheDocument();
	});

	it("has no clear button without onClear, and supports custom text", () => {
		render(
			<ActionBar
				count={2}
				formatCount={(n) => `${n} archivos`}
				announcement="Hay acciones."
				aria-label="Acciones"
			/>,
		);
		expect(screen.getByRole("group", { name: "Acciones" })).toHaveTextContent("2 archivos");
		expect(screen.getByRole("status")).toHaveTextContent("2 archivos. Hay acciones.");
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("forwards ref and className", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(<ActionBar count={1} ref={ref} className="extra" />);
		expect(ref.current).toBe(screen.getByRole("group"));
		expect(ref.current).toHaveClass("extra");
	});
});
