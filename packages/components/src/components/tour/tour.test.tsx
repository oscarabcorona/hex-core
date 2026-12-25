import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent, DialogTitle } from "../dialog/dialog.js";
import { Tour, type TourProps, type TourStep } from "./tour.js";

/** Window rectangles by element id. The card is 300x100 in a 1000x800 window. */
let rects: Record<string, DOMRect> = {};
const scrolled: string[] = [];

beforeEach(() => {
	rects = {
		search: new DOMRect(400, 300, 200, 40),
		create: new DOMRect(800, 700, 100, 40),
	};
	scrolled.length = 0;
	vi.stubGlobal("innerHeight", 800);
	vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
	vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300);
	vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(100);
	vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
		this: HTMLElement,
	) {
		return rects[this.id] ?? new DOMRect();
	});
	vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
		scrolled.push(this.id);
	});
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const steps: TourStep[] = [
	{ target: "#search", title: "Search", content: "Find an order." },
	{ target: "#create", title: "Create" },
	{ title: "All set" },
];

/**
 * Page around the component under test.
 * @returns The test tree.
 */
function Harness(props: Partial<TourProps>) {
	const [open, setOpen] = React.useState(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				Start
			</button>
			<div id="search">Search box</div>
			<div id="create">Create box</div>
			<Tour steps={steps} open={open} onOpenChange={setOpen} {...props} />
		</>
	);
}

const card = (name: string) => screen.getByRole("dialog", { name });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const highlight = () => document.querySelector("[data-tour-highlight]");

describe("Tour", () => {
	it("highlights the target, scrolls to it, and focuses the card", async () => {
		render(<Harness />);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		await press("Start");
		expect(card("Search")).toHaveFocus();
		expect(card("Search")).toHaveAccessibleDescription("Find an order.");
		expect(card("Search")).toHaveTextContent("Step 1 of 3");
		expect(scrolled).toEqual(["search"]);
		expect(highlight()).toHaveStyle({
			left: "394px",
			top: "294px",
			width: "212px",
			height: "52px",
		});
		// Below the padded target, centered on it.
		expect(card("Search")).toHaveStyle({ left: "350px", top: "358px" });
	});

	it("goes next and back, refocusing the card, then completes and returns focus", async () => {
		const onComplete = vi.fn();
		const onSkip = vi.fn();
		render(<Harness onComplete={onComplete} onSkip={onSkip} />);
		await press("Start");
		expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
		await press("Next");
		expect(card("Create")).toHaveFocus();
		await press("Back");
		expect(card("Search")).toHaveFocus();
		await press("Next");
		await press("Next");
		expect(card("All set")).toHaveFocus();
		expect(screen.queryByRole("button", { name: "Skip tour" })).not.toBeInTheDocument();
		await press("Done");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(onComplete).toHaveBeenCalledOnce();
		expect(onSkip).not.toHaveBeenCalled();
		expect(screen.getByRole("button", { name: "Start" })).toHaveFocus();
	});

	it("leaves by Escape or the skip button, and starts over next time", async () => {
		const user = userEvent.setup();
		const onSkip = vi.fn();
		render(<Harness onSkip={onSkip} />);
		await press("Start");
		await press("Next");
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Start" })).toHaveFocus();
		await press("Start");
		await press("Skip tour");
		expect(onSkip).toHaveBeenCalledTimes(2);
	});

	it("works over an open dialog, which stays open", async () => {
		const user = userEvent.setup();
		const onDialogChange = vi.fn();
		render(
			<Dialog defaultOpen onOpenChange={onDialogChange}>
				<DialogContent aria-describedby={undefined}>
					<DialogTitle>Settings</DialogTitle>
					<Harness />
				</DialogContent>
			</Dialog>,
		);
		await user.click(screen.getByRole("button", { name: "Start" }));
		expect(card("Search")).toHaveFocus();
		await user.tab();
		await user.tab();
		expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
		await user.keyboard("{Enter}");
		expect(card("Create")).toHaveFocus();
		await user.click(screen.getByRole("button", { name: "Next" }));
		expect(card("All set")).toBeInTheDocument();
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog", { name: "All set" })).not.toBeInTheDocument();
		expect(onDialogChange).not.toHaveBeenCalled();
		expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Start" })).toHaveFocus();
	});

	it("does not count as a click outside of a dialog it is not rendered in", async () => {
		const user = userEvent.setup();
		const onDialogChange = vi.fn();
		/**
		 * A page-level tour, started from a dialog.
		 * @returns The test tree.
		 */
		function Page() {
			const [open, setOpen] = React.useState(false);
			return (
				<>
					<Dialog defaultOpen onOpenChange={onDialogChange}>
						<DialogContent aria-describedby={undefined}>
							<DialogTitle>Settings</DialogTitle>
							<button type="button" onClick={() => setOpen(true)}>
								Start
							</button>
						</DialogContent>
					</Dialog>
					<Tour steps={steps} open={open} onOpenChange={setOpen} />
				</>
			);
		}
		render(<Page />);
		await user.click(screen.getByRole("button", { name: "Start" }));
		await user.click(screen.getByRole("button", { name: "Next" }));
		expect(card("Create")).toHaveFocus();
		await user.keyboard("{Escape}");
		expect(onDialogChange).not.toHaveBeenCalled();
		expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();
	});

	it("leaves Escape to an open control in the card", async () => {
		const user = userEvent.setup();
		const onSkip = vi.fn();
		const content = (
			<input aria-label="City" role="combobox" aria-controls="none" aria-expanded="true" onKeyDown={(event) => event.preventDefault()} />
		);
		render(<Tour defaultOpen steps={[{ title: "Pick", content }]} onSkip={onSkip} />);
		await user.click(screen.getByRole("combobox"));
		await user.keyboard("{Escape}");
		expect(onSkip).not.toHaveBeenCalled();
	});

	it("keeps Tab inside the card", async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await press("Start");
		await user.tab();
		expect(screen.getByRole("button", { name: "Skip tour" })).toHaveFocus();
		await user.tab();
		await user.tab();
		expect(screen.getByRole("button", { name: "Skip tour" })).toHaveFocus();
	});

	it("flips to a side with room", async () => {
		render(<Harness defaultStep={1} />);
		await press("Start");
		// No room below 700px, so the card goes above and is kept off the right edge.
		expect(card("Create")).toHaveStyle({ left: "692px", top: "582px" });
	});

	it.each(["#nowhere", "###"])("centers the card when %s finds nothing", async (target) => {
		render(<Harness steps={[{ target, title: "Lost" }]} />);
		await press("Start");
		expect(highlight()).toBeNull();
		expect(card("Lost")).toHaveStyle({ left: "350px", top: "350px" });
	});

	it("follows a target that appears, then disappears", async () => {
		rects.late = new DOMRect(100, 100, 50, 50);
		const tree = (present: boolean) => (
			<>
				{present && <div id="late" />}
				<Tour defaultOpen steps={[{ target: "#late", title: "Late" }]} />
			</>
		);
		const { rerender } = render(tree(false));
		expect(highlight()).toBeNull();
		rerender(tree(true));
		await waitFor(() => expect(highlight()).toHaveStyle({ left: "94px" }));
		expect(scrolled).toEqual(["late"]);
		rerender(tree(false));
		await waitFor(() => expect(highlight()).toBeNull());
	});

	it("re-measures when the window resizes", async () => {
		render(<Harness />);
		await press("Start");
		rects.search = new DOMRect(100, 300, 200, 40);
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});
		await waitFor(() => expect(highlight()).toHaveStyle({ left: "94px" }));
	});

	it("can be controlled by step, and accepts a ref target, labels, ref and className", async () => {
		const onStepChange = vi.fn();
		const target = React.createRef<HTMLDivElement>();
		const ref = React.createRef<HTMLDivElement>();
		render(
			<>
				<div ref={target} id="search" />
				<Tour
					defaultOpen
					step={0}
					onStepChange={onStepChange}
					steps={[{ target, title: "Uno" }, { title: "Dos" }]}
					labels={{ next: "Siguiente", progress: (n, total) => `Paso ${n} de ${total}` }}
					ref={ref}
					className="extra"
				/>
			</>,
		);
		expect(highlight()).toHaveStyle({ left: "394px" });
		expect(card("Uno")).toHaveTextContent("Paso 1 de 2");
		await press("Siguiente");
		expect(onStepChange).toHaveBeenCalledWith(1);
		expect(card("Uno")).toBeInTheDocument();
		expect(ref.current).toBe(card("Uno"));
		expect(ref.current).toHaveClass("extra");
	});

	it("scrolls a card that is taller than the window", () => {
		render(<Tour defaultOpen steps={[{ title: "Long" }]} />);
		expect(card("Long")).toHaveClass("max-h-[calc(100dvh-1rem)]", "overflow-y-auto");
	});

	it("renders nothing without steps", () => {
		render(<Tour defaultOpen steps={[]} />);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});
});
