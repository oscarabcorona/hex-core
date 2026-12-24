import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Popconfirm, type PopconfirmProps } from "./popconfirm.js";

const button = (name: string) => screen.getByRole("button", { name });
const setup = (props: Partial<PopconfirmProps> = {}) =>
	render(
		<Popconfirm
			title="Archive project?"
			description="You can restore it later."
			confirmLabel="Archive"
			onConfirm={() => {}}
			{...props}
		>
			<button type="button">Open</button>
		</Popconfirm>,
	);

/**
 * A promise settled by the test.
 * @returns The promise with its resolve and reject
 */
function deferred() {
	let resolve = () => {};
	let reject = (_error: Error) => {};
	const promise = new Promise<void>((onResolve, onReject) => {
		resolve = onResolve;
		reject = onReject;
	});
	return { promise, resolve, reject };
}

describe("Popconfirm", () => {
	it("opens a dialog named by the title with focus on Cancel", async () => {
		setup();
		await userEvent.click(button("Open"));
		expect(screen.getByRole("dialog", { name: "Archive project?" })).toHaveAccessibleDescription(
			"You can restore it later.",
		);
		expect(button("Cancel")).toHaveFocus();
	});

	it("runs a synchronous action once, closes and returns focus to the trigger", async () => {
		const onConfirm = vi.fn();
		const onCancel = vi.fn();
		setup({ onConfirm, onCancel });
		await userEvent.click(button("Open"));
		await userEvent.tab();
		await userEvent.keyboard("{Enter}");
		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(onCancel).not.toHaveBeenCalled();
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(button("Open")).toHaveFocus();
	});

	it.each([
		["the button", () => userEvent.click(button("Cancel"))],
		["Escape", () => userEvent.keyboard("{Escape}")],
	])("cancels with %s and returns focus", async (_name, cancel) => {
		const onConfirm = vi.fn();
		const onCancel = vi.fn();
		setup({ onConfirm, onCancel });
		await userEvent.click(button("Open"));
		await cancel();
		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(onConfirm).not.toHaveBeenCalled();
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(button("Open")).toHaveFocus();
	});

	it("stays open, keeps focus and ignores input while pending", async () => {
		const task = deferred();
		const onConfirm = vi.fn(() => task.promise);
		const onCancel = vi.fn();
		setup({ onConfirm, onCancel });
		await userEvent.click(button("Open"));
		await userEvent.click(button("Archive"));
		expect(button("Archive")).toHaveAttribute("aria-busy", "true");
		expect(button("Archive")).toHaveFocus();
		await userEvent.click(button("Archive"));
		await userEvent.click(button("Cancel"));
		await userEvent.keyboard("{Escape}");
		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(onCancel).not.toHaveBeenCalled();
		expect(screen.getByRole("dialog")).toBeInTheDocument();
		await act(async () => task.resolve());
		expect(screen.queryByRole("dialog")).toBeNull();
		await waitFor(() => expect(button("Open")).toHaveFocus());
	});

	it("shows the error, stays open and allows another try", async () => {
		const task = deferred();
		const onError = vi.fn();
		const onConfirm = vi.fn().mockReturnValueOnce(task.promise).mockReturnValueOnce(undefined);
		setup({ onConfirm, onError, errorMessage: "Could not archive." });
		await userEvent.click(button("Open"));
		await userEvent.click(button("Archive"));
		const failure = new Error("offline");
		await act(async () => task.reject(failure));
		expect(screen.getByRole("alert")).toHaveTextContent("Could not archive.");
		expect(onError).toHaveBeenCalledWith(failure);
		await userEvent.click(button("Archive"));
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("handles an action that throws right away", async () => {
		setup({
			onConfirm: () => {
				throw new Error("no");
			},
		});
		await userEvent.click(button("Open"));
		await userEvent.click(button("Archive"));
		expect(screen.getByRole("alert")).toBeInTheDocument();
	});

	it("follows the controlled open state", async () => {
		const onOpenChange = vi.fn();
		setup({ open: true, onOpenChange });
		await userEvent.click(button("Cancel"));
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("does not open from a disabled trigger", async () => {
		render(
			<Popconfirm title="Sure?" onConfirm={() => {}}>
				<button type="button" disabled>
					Open
				</button>
			</Popconfirm>,
		);
		await userEvent.click(button("Open"));
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("forwards ref and className to the panel", () => {
		const ref = React.createRef<HTMLDivElement>();
		setup({ defaultOpen: true, ref, className: "custom" });
		expect(ref.current).toBe(screen.getByRole("dialog"));
		expect(ref.current).toHaveClass("custom");
	});
});

describe("after a failure", () => {
	it("opens clean when the owner closed it with the error showing", async () => {
		const confirm = (open: boolean) => (
			<Popconfirm
				open={open}
				title="Archive project?"
				confirmLabel="Archive"
				onConfirm={() => Promise.reject(new Error("no"))}
			>
				<button type="button">Open</button>
			</Popconfirm>
		);
		const { rerender } = render(confirm(true));
		await userEvent.click(button("Archive"));
		expect(await screen.findByRole("alert")).toBeInTheDocument();
		rerender(confirm(false));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		rerender(confirm(true));
		expect(screen.getByRole("dialog")).toBeInTheDocument();
		expect(screen.queryByRole("alert")).toBeNull();
	});
});
