import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent, DialogTitle } from "../dialog/dialog.js";
import { FloatingPanel, type FloatingPanelProps } from "./floating-panel.js";

let areaWidth = 1000;

beforeEach(() => {
	areaWidth = 1000;
	vi.stubGlobal("innerHeight", 800);
	vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => areaWidth);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const bounds = { x: 100, y: 100, width: 300, height: 200 };
const panel = () => screen.getByRole("dialog", { name: "Notes" });
const handle = (name: string) => screen.getByRole("button", { name });
const renderPanel = (props: Partial<FloatingPanelProps> = {}) =>
	render(
		<FloatingPanel title="Notes" defaultOpen defaultBounds={bounds} {...props}>
			Body
		</FloatingPanel>,
	);

/** Drag from (0, 0) by a distance, through the pointer events a browser sends. */
function drag(target: Element, dx: number, dy: number) {
	fireEvent.pointerDown(target, { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
	fireEvent.pointerMove(target, { pointerId: 1, clientX: dx, clientY: dy });
	fireEvent.pointerUp(target, { pointerId: 1 });
}

describe("FloatingPanel", () => {
	it("is a named, non-modal dialog that leaves focus alone when open from the start", () => {
		renderPanel();
		expect(panel()).not.toHaveAttribute("aria-modal");
		expect(panel()).toHaveStyle({ left: "100px", top: "100px", width: "300px", height: "200px" });
		expect(document.body).toHaveFocus();
	});

	it("moves by pointer and stays inside the window", () => {
		renderPanel();
		drag(screen.getByRole("heading"), 50, -30);
		expect(panel()).toHaveStyle({ left: "150px", top: "70px" });
		fireEvent.pointerMove(screen.getByRole("heading"), { pointerId: 1, clientX: 400, clientY: 0 });
		expect(panel()).toHaveStyle({ left: "150px" });
		drag(screen.getByRole("heading"), 5000, 5000);
		expect(panel()).toHaveStyle({ left: "700px", top: "600px" });
		drag(screen.getByRole("heading"), -5000, -5000);
		expect(panel()).toHaveStyle({ left: "0px", top: "0px" });
	});

	it("ignores a second finger during a drag, and accepts a new drag after one that never ended", () => {
		renderPanel();
		const bar = screen.getByRole("heading");
		fireEvent.pointerDown(bar, { button: 0, pointerId: 1, isPrimary: true, clientX: 0, clientY: 0 });
		fireEvent.pointerMove(bar, { pointerId: 1, clientX: 50, clientY: 0 });
		fireEvent.pointerDown(bar, { button: 0, pointerId: 2, isPrimary: false, clientX: 90, clientY: 0 });
		fireEvent.pointerMove(bar, { pointerId: 2, clientX: 200, clientY: 0 });
		fireEvent.pointerUp(bar, { pointerId: 2 });
		expect(panel()).toHaveStyle({ left: "150px" });
		fireEvent.pointerMove(bar, { pointerId: 1, clientX: 51, clientY: 0 });
		expect(panel()).toHaveStyle({ left: "151px" });
		fireEvent.pointerDown(bar, { button: 0, pointerId: 3, isPrimary: true, clientX: 0, clientY: 0 });
		fireEvent.pointerMove(bar, { pointerId: 3, clientX: 10, clientY: 0 });
		expect(panel()).toHaveStyle({ left: "161px" });
	});

	it("resizes by pointer between its minimum and the window edge", () => {
		renderPanel({ minWidth: 220, minHeight: 150 });
		drag(handle("Resize panel"), 40, 20);
		expect(panel()).toHaveStyle({ width: "340px", height: "220px" });
		drag(handle("Resize panel"), 5000, 5000);
		expect(panel()).toHaveStyle({ left: "100px", width: "900px", height: "700px" });
		drag(handle("Resize panel"), -5000, -5000);
		expect(panel()).toHaveStyle({ width: "220px", height: "150px" });
	});

	it("moves and resizes from the keyboard", async () => {
		const user = userEvent.setup();
		renderPanel();
		act(() => handle("Move panel").focus());
		expect(handle("Move panel")).toHaveAccessibleDescription(/arrow keys/);
		await user.keyboard("{ArrowRight}{ArrowDown}{Shift>}{ArrowRight}{/Shift}");
		expect(panel()).toHaveStyle({ left: "160px", top: "110px" });
		await user.keyboard("{ArrowLeft}{ArrowUp}");
		expect(panel()).toHaveStyle({ left: "150px", top: "100px" });
		act(() => handle("Resize panel").focus());
		await user.keyboard("{ArrowRight}{ArrowDown}");
		expect(panel()).toHaveStyle({ width: "310px", height: "210px" });
	});

	it("fits a shrinking window and grows back", () => {
		renderPanel();
		areaWidth = 250;
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});
		expect(panel()).toHaveStyle({ left: "0px", width: "250px" });
		areaWidth = 1000;
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});
		expect(panel()).toHaveStyle({ left: "100px", width: "300px" });
	});

	it("minimizes and restores, keeping the content mounted", async () => {
		const user = userEvent.setup();
		const onMinimizedChange = vi.fn();
		renderPanel({ onMinimizedChange });
		await user.click(handle("Minimize panel"));
		expect(handle("Minimize panel")).toHaveAttribute("aria-pressed", "true");
		expect(screen.getByText("Body")).not.toBeVisible();
		expect(screen.queryByRole("button", { name: "Resize panel" })).not.toBeInTheDocument();
		expect(panel()).toHaveStyle({ height: "44px" });
		await user.click(handle("Minimize panel"));
		expect(screen.getByText("Body")).toBeVisible();
		expect(onMinimizedChange.mock.calls).toEqual([[true], [false]]);
	});

	it("takes focus when opened by the user, closes on Escape, and gives focus back", async () => {
		const user = userEvent.setup();
		/**
		 * Page around the component under test.
		 * @returns The test tree.
		 */
		function Harness() {
			const [open, setOpen] = React.useState(false);
			return (
				<>
					<button type="button" onClick={() => setOpen(true)}>
						Open
					</button>
					<FloatingPanel title="Notes" open={open} onOpenChange={setOpen}>
						Body
					</FloatingPanel>
				</>
			);
		}
		render(<Harness />);
		await user.click(handle("Open"));
		expect(panel()).toHaveFocus();
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(handle("Open")).toHaveFocus();
		await user.click(handle("Open"));
		await user.click(handle("Close panel"));
		expect(handle("Open")).toHaveFocus();
	});

	it("open from the start, gives focus back to where the user tabbed in from", async () => {
		const user = userEvent.setup();
		const { rerender } = render(<button type="button">Before</button>);
		rerender(
			<>
				<button type="button">Before</button>
				<FloatingPanel title="Notes" defaultOpen>
					Body
				</FloatingPanel>
			</>,
		);
		act(() => handle("Before").focus());
		await user.tab();
		expect(handle("Move panel")).toHaveFocus();
		await user.tab();
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(handle("Before")).toHaveFocus();
	});

	it("does not take focus from the page when it closes from outside", async () => {
		const user = userEvent.setup();
		const view = (open: boolean) => (
			<>
				<button type="button">Before</button>
				<input aria-label="Search" />
				<FloatingPanel title="Notes" open={open}>
					Body
				</FloatingPanel>
			</>
		);
		const { rerender } = render(view(false));
		act(() => handle("Before").focus());
		rerender(view(true));
		await user.click(screen.getByRole("textbox"));
		rerender(view(false));
		expect(screen.getByRole("textbox")).toHaveFocus();
	});

	it("works inside a modal dialog given as boundary, and takes Escape first", async () => {
		const user = userEvent.setup();
		/**
		 * Dialog with a panel in it.
		 * @returns The test tree.
		 */
		function Harness() {
			const content = React.useRef<HTMLDivElement>(null);
			const [open, setOpen] = React.useState(false);
			return (
				<Dialog defaultOpen>
					<DialogContent ref={content} aria-describedby={undefined}>
						<DialogTitle>Settings</DialogTitle>
						<button type="button" onClick={() => setOpen(true)}>
							Open
						</button>
						<FloatingPanel title="Notes" open={open} onOpenChange={setOpen} boundary={content}>
							Body
						</FloatingPanel>
					</DialogContent>
				</Dialog>
			);
		}
		render(<Harness />);
		await user.click(handle("Open"));
		expect(panel()).toHaveFocus();
		await user.click(handle("Minimize panel"));
		expect(panel()).toHaveAttribute("data-minimized");
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog", { name: "Notes" })).not.toBeInTheDocument();
		expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();
		expect(handle("Open")).toHaveFocus();
	});

	it("makes content that overflows a named tab stop, and only then", async () => {
		let height = 500;
		vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(200);
		vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(() => height);
		vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(0);
		const { rerender } = renderPanel();
		const region = screen.getByRole("region", { name: "Notes" });
		expect(region).toHaveAttribute("tabindex", "0");
		act(() => region.focus());
		height = 100;
		rerender(
			<FloatingPanel title="Notes" defaultOpen defaultBounds={bounds}>
				Less
			</FloatingPanel>,
		);
		await waitFor(() => expect(screen.queryByRole("region")).not.toBeInTheDocument());
		expect(screen.getByText("Less")).toHaveAttribute("tabindex", "-1");
		expect(screen.getByText("Less")).toHaveFocus();
	});

	it("reports changes without moving when bounds are controlled", async () => {
		const user = userEvent.setup();
		const onBoundsChange = vi.fn();
		renderPanel({ bounds, onBoundsChange });
		act(() => handle("Move panel").focus());
		await user.keyboard("{ArrowRight}");
		expect(onBoundsChange).toHaveBeenCalledWith({ ...bounds, x: 110 });
		expect(panel()).toHaveStyle({ left: "100px" });
	});

	it("renders inside a boundary element", () => {
		/**
		 * Page around the component under test.
		 * @returns The test tree.
		 */
		function Harness() {
			const ref = React.useRef<HTMLDivElement>(null);
			return (
				<div ref={ref} data-testid="area">
					<FloatingPanel title="Notes" defaultOpen boundary={ref}>
						Body
					</FloatingPanel>
				</div>
			);
		}
		render(<Harness />);
		expect(screen.getByTestId("area")).toContainElement(panel());
	});

	it("supports resizable={false}, custom labels, ref and className", () => {
		const ref = React.createRef<HTMLDivElement>();
		renderPanel({ resizable: false, labels: { close: "Cerrar" }, ref, className: "extra" });
		expect(screen.queryByRole("button", { name: "Resize panel" })).not.toBeInTheDocument();
		expect(handle("Cerrar")).toBeInTheDocument();
		expect(ref.current).toBe(panel());
		expect(ref.current).toHaveClass("extra");
	});
});
