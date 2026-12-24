// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogTitle,
	DialogTrigger,
} from "../../src/components/dialog/dialog.js";
import { endAnimations } from "./catalog/setup.js";
import { explore, type Law } from "./explore.js";
import { record } from "./record.js";

/** What a user can tell about a dialog. */
interface Reading {
	/** Whether the dialog is on the page. */
	open: boolean;
	/** Where the keyboard is. */
	focus: "trigger" | "dialog" | "outside" | "nowhere";
	/** Whether the dialog has a name and a description that exist. */
	labelled: boolean;
	/** What the trigger tells a screen reader. */
	expanded: string | null;
}

/** Let React finish, and take a closed dialog off the page by ending its exit animation. */
const settle = async () => {
	const tick = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
	await tick();
	await act(async () => endAnimations());
	await tick();
};

const CONFIGS = [true, false].flatMap((modal) =>
	[true, false].flatMap((defaultOpen) => [true, false].map((scrollable) => ({ modal, defaultOpen, scrollable }))),
);

describe("dialog: laws hold after every sequence of actions", () => {
	it.each(CONFIGS)("%o", async ({ modal, defaultOpen, scrollable }) => {
		const mount = () => {
			let calls: unknown[] = [];
			const { container } = render(
				<>
					<Dialog modal={modal} defaultOpen={defaultOpen} onOpenChange={(open) => calls.push(open)}>
						<DialogTrigger>Open</DialogTrigger>
						<DialogContent scrollable={scrollable}>
							<DialogTitle>Title</DialogTitle>
							<DialogDescription>Text</DialogDescription>
							<input aria-label="Name" />
							<DialogClose>Cancel</DialogClose>
						</DialogContent>
					</Dialog>
					<button type="button">Outside</button>
				</>,
			);
			const user = userEvent.setup({ pointerEventsCheck: 0, delay: null });
			const find = (text: string) =>
				[...document.querySelectorAll("button")].find((button) => button.textContent === text);
			const dialog = () => document.querySelector("[role=dialog]");
			const click = (text: string) => ({
				name: `click ${text}`,
				run: async () => {
					const target = find(text);
					// A modal dialog covers the page, so a real pointer can't reach what is behind it.
					const covered = modal && dialog() !== null && !dialog()?.contains(target ?? null);
					if (target && !covered) await user.click(target);
				},
			});
			const actions = [
				click("Open"),
				click("Cancel"),
				click("Close"),
				click("Outside"),
				{
					name: "click the backdrop",
					run: async () => {
						const backdrop = document.querySelector(".fixed.inset-0");
						if (backdrop) await user.click(backdrop);
					},
				},
				{ name: "press Escape", run: () => user.keyboard("{Escape}") },
				{ name: "press Tab", run: () => user.tab() },
				{ name: "press Shift+Tab", run: () => user.tab({ shift: true }) },
				{ name: "press Enter", run: () => user.keyboard("{Enter}") },
			];
			const read = (): Reading => {
				const panel = dialog();
				const active = document.activeElement;
				const named = (attribute: string) =>
					Boolean(document.getElementById(panel?.getAttribute(attribute) ?? "")?.textContent);
				return {
					open: panel !== null,
					focus: panel?.contains(active)
						? "dialog"
						: active === find("Open")
							? "trigger"
							: active === find("Outside")
								? "outside"
								: "nowhere",
					labelled: named("aria-labelledby") && named("aria-describedby"),
					expanded: find("Open")?.getAttribute("aria-expanded") ?? null,
				};
			};
			const takeCalls = () => {
				const taken = calls;
				calls = [];
				return taken;
			};
			return { container, subject: { actions, read, takeCalls } };
		};

		const laws: Law<Reading>[] = [
			{ name: "an open dialog has a name and a description", holds: ({ after }) => !after.open || after.labelled },
			{ name: "the trigger says whether it is open", holds: ({ after }) => after.expanded === String(after.open) },
			{ name: "a modal dialog keeps the keyboard inside", holds: ({ after }) => !(modal && after.open) || after.focus === "dialog" },
			{ name: "opening moves the keyboard inside", holds: ({ before, after }) => !(before && !before.open && after.open) || after.focus === "dialog" },
			{ name: "Escape always closes", holds: ({ action, after }) => action !== "press Escape" || !after.open },
			{ name: "Cancel and Close always close", holds: ({ action, after }) => !(action === "click Cancel" || action === "click Close") || !after.open },
			{
				name: "closing gives the keyboard back to the trigger, or to what was clicked outside",
				holds: ({ before, action, after }) =>
					!(before?.open && !after.open) ||
					after.focus === (action === "click Outside" ? "outside" : "trigger"),
			},
			{
				name: "every change is reported once, and nothing else is",
				holds: ({ before, after, calls }) =>
					!before || (before.open === after.open ? calls.length === 0 : calls.length === 1 && calls[0] === after.open),
			},
		];
		const result = await explore(mount, laws, { settle });
		expect(result.complete).toBe(true);
		record({ component: "dialog", kind: "settings", cases: result.steps, what: "every sequence of actions with every combination of its settings" });
	}, 120_000);
});
