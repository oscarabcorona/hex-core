import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent, DialogTitle } from "../../components/dialog/dialog.js";
import { Confirmation } from "./confirmation.js";

const button = (name: string) => screen.getByRole("button", { name });

/**
 * A promise that the test settles by hand.
 * @returns The promise and its two switches.
 */
function deferred() {
	let resolve = () => {};
	let reject = () => {};
	const promise = new Promise<void>((yes, no) => {
		resolve = yes;
		reject = () => no(new Error("offline"));
	});
	return { promise, resolve: () => resolve(), reject: () => reject() };
}

describe("Confirmation", () => {
	it("is a group named by the title and described by the description", () => {
		render(<Confirmation title="Send it?" description="Ana gets an email." />);
		expect(screen.getByRole("group", { name: "Send it?" })).toHaveAccessibleDescription("Ana gets an email.");
	});

	it("shows the tool, its arguments and a preview", () => {
		render(
			<Confirmation title="Run?" toolName="refund" args={{ amount: 40 }}>
				<p>Preview</p>
			</Confirmation>,
		);
		expect(screen.getByText("refund")).toBeInTheDocument();
		expect(screen.getByRole("region", { name: "Arguments of refund" })).toHaveTextContent('{ "amount": 40 }');
		expect(screen.getByText("Preview")).toBeInTheDocument();
	});

	it("prints arguments that JSON can't hold", () => {
		const circular: { self?: unknown } = {};
		circular.self = circular;
		const { rerender } = render(<Confirmation title="Run?" args={circular} />);
		expect(screen.getByRole("region")).toHaveTextContent('{ "self": "[circular]" }');
		rerender(<Confirmation title="Run?" args={10n} />);
		expect(screen.getByRole("region")).toHaveTextContent("10n");
		const shared = { id: 1 };
		rerender(
			<Confirmation title="Run?" args={{ cents: 10n, to: undefined, tags: new Set(["a"]), first: shared, second: shared }} />,
		);
		expect(screen.getByRole("region")).toHaveTextContent(
			'{ "cents": "10n", "to": "[undefined]", "tags": [ "a" ], "first": { "id": 1 }, "second": { "id": 1 } }',
		);
	});

	it("says so when the arguments can't be read", () => {
		const args = {
			toJSON() {
				throw new Error("no");
			},
		};
		render(<Confirmation title="Run?" args={args} />);
		expect(screen.getByRole("region")).toHaveTextContent("These arguments can't be shown.");
	});

	it("approves with the keyboard and moves focus to the result", async () => {
		const onDecision = vi.fn();
		render(<Confirmation title="Run?" onDecision={onDecision} />);
		await userEvent.tab();
		expect(button("Reject")).toHaveFocus();
		await userEvent.tab();
		await userEvent.keyboard("{Enter}");
		expect(onDecision).toHaveBeenCalledExactlyOnceWith({ approved: true });
		expect(screen.getByText("Approved")).toHaveFocus();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("rejects at once without askReason", async () => {
		const onDecision = vi.fn();
		render(<Confirmation title="Run?" onDecision={onDecision} />);
		await userEvent.click(button("Reject"));
		expect(onDecision).toHaveBeenCalledExactlyOnceWith({ approved: false });
		expect(screen.getByText("Rejected")).toBeInTheDocument();
	});

	it("collects a reason, and Escape goes back", async () => {
		const onDecision = vi.fn();
		render(<Confirmation title="Run?" askReason onDecision={onDecision} />);
		await userEvent.click(button("Reject"));
		const field = screen.getByRole("textbox", { name: "Reason (optional)" });
		expect(field).toHaveFocus();
		await userEvent.keyboard("{Escape}");
		expect(button("Reject")).toHaveFocus();
		expect(onDecision).not.toHaveBeenCalled();
		await userEvent.keyboard("{Enter}");
		await userEvent.type(screen.getByRole("textbox"), "  Wrong order  ");
		await userEvent.click(button("Reject"));
		expect(onDecision).toHaveBeenCalledExactlyOnceWith({ approved: false, reason: "Wrong order" });
	});

	it("reports the remember checkbox on approval", async () => {
		const onDecision = vi.fn();
		render(<Confirmation title="Run?" rememberLabel="Always allow" onDecision={onDecision} />);
		await userEvent.click(screen.getByRole("checkbox", { name: "Always allow" }));
		await userEvent.click(button("Approve"));
		expect(onDecision).toHaveBeenCalledWith({ approved: true, remember: true });
	});

	it("locks while the decision is sent, and ignores more clicks", async () => {
		const request = deferred();
		const onDecision = vi.fn(() => request.promise);
		render(<Confirmation title="Run?" onDecision={onDecision} />);
		await userEvent.dblClick(button("Approve"));
		await userEvent.click(button("Reject"));
		expect(onDecision).toHaveBeenCalledTimes(1);
		expect(button("Sending…")).toHaveAttribute("aria-disabled", "true");
		expect(screen.getByRole("group")).toHaveAttribute("aria-busy", "true");
		await act(async () => request.resolve());
		expect(screen.getByText("Approved")).toHaveFocus();
	});

	it("stays pending, says so and allows a retry when sending fails", async () => {
		const request = deferred();
		const onDecision = vi.fn(() => request.promise);
		render(<Confirmation title="Run?" onDecision={onDecision} errorMessage="Offline" />);
		await userEvent.click(button("Approve"));
		await act(async () => request.reject());
		expect(screen.getByRole("alert")).toHaveTextContent("Offline");
		await userEvent.click(button("Approve"));
		expect(onDecision).toHaveBeenCalledTimes(2);
	});

	it("shows a failure when onDecision throws", async () => {
		render(
			<Confirmation
				title="Run?"
				onDecision={() => {
					throw new Error("no");
				}}
			/>,
		);
		await userEvent.click(button("Approve"));
		expect(screen.getByRole("alert")).toHaveTextContent("could not be sent");
		expect(button("Approve")).toBeInTheDocument();
	});

	it("leaves a controlled state to the parent", async () => {
		const { rerender } = render(<Confirmation title="Run?" state="pending" />);
		await userEvent.click(button("Approve"));
		expect(button("Approve")).toBeInTheDocument();
		rerender(<Confirmation title="Run?" state="approved" />);
		expect(screen.getByText("Approved")).toBeInTheDocument();
	});

	it("accepts one decision while a controlled state is still pending", async () => {
		const onDecision = vi.fn();
		const { rerender } = render(<Confirmation title="Run?" state="pending" onDecision={onDecision} />);
		await userEvent.click(button("Approve"));
		await userEvent.click(button("Reject"));
		expect(onDecision).toHaveBeenCalledExactlyOnceWith({ approved: true });
		expect(button("Reject")).toHaveAttribute("aria-disabled", "true");
		// The parent answers, then asks again.
		rerender(<Confirmation title="Run?" state="approved" onDecision={onDecision} />);
		rerender(<Confirmation title="Run?" state="pending" onDecision={onDecision} />);
		await userEvent.click(button("Reject"));
		expect(onDecision).toHaveBeenCalledTimes(2);
	});

	it("starts over for a new request and ignores the answer to the old one", async () => {
		const request = deferred();
		const onDecision = vi.fn(() => request.promise);
		const view = (requestId: string) => (
			<Confirmation requestId={requestId} title="Run?" askReason rememberLabel="Always" onDecision={onDecision} />
		);
		const { rerender } = render(view("a"));
		await userEvent.click(screen.getByRole("checkbox"));
		await userEvent.click(button("Reject"));
		await userEvent.type(screen.getByRole("textbox"), "Not this one");
		await userEvent.click(button("Reject"));
		rerender(view("b"));
		await act(async () => request.resolve());
		expect(screen.queryByText("Rejected")).toBeNull();
		expect(screen.getByRole("checkbox")).not.toBeChecked();
		await userEvent.click(button("Reject"));
		expect(screen.getByRole("textbox")).toHaveValue("");
		await userEvent.click(button("Reject"));
		expect(onDecision).toHaveBeenLastCalledWith({ approved: false });
	});

	it("waits for a promise that is not a native one", async () => {
		let fail = () => {};
		const thenable: PromiseLike<void> = {
			then: (yes, no) =>
				new Promise<void>((_resolve, reject) => {
					fail = () => reject(new Error("offline"));
				}).then(yes, no),
		};
		render(<Confirmation title="Run?" onDecision={() => thenable} />);
		await userEvent.click(button("Approve"));
		expect(button("Sending…")).toBeInTheDocument();
		await act(async () => fail());
		expect(screen.getByRole("alert")).toHaveTextContent("could not be sent");
	});

	it("leaves focus alone when the user moved on while it was sent", async () => {
		const request = deferred();
		render(
			<>
				<Confirmation title="Run?" onDecision={() => request.promise} />
				<textarea aria-label="Message" />
			</>,
		);
		await userEvent.click(button("Approve"));
		await userEvent.click(screen.getByRole("textbox", { name: "Message" }));
		await act(async () => request.resolve());
		expect(screen.getByText("Approved")).toBeInTheDocument();
		expect(screen.getByRole("textbox", { name: "Message" })).toHaveFocus();
	});

	it("goes back with Escape without closing a dialog around it", async () => {
		render(
			<Dialog defaultOpen>
				<DialogContent>
					<DialogTitle>Chat</DialogTitle>
					<Confirmation title="Run?" askReason />
				</DialogContent>
			</Dialog>,
		);
		await userEvent.click(button("Reject"));
		await userEvent.keyboard("{Escape}");
		expect(button("Reject")).toHaveFocus();
		await userEvent.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("can be translated, the high-risk notice included", async () => {
		const labels = {
			highRisk: "No se puede deshacer",
			arguments: () => "Datos",
			reason: "Motivo",
			back: "Atrás",
			rejected: "Rechazado",
		};
		const { rerender } = render(<Confirmation title="Run?" risk="high" askReason args={{}} labels={labels} />);
		expect(screen.getByText("No se puede deshacer")).toBeInTheDocument();
		expect(screen.getByRole("region", { name: "Datos" })).toBeInTheDocument();
		await userEvent.click(button("Reject"));
		expect(screen.getByRole("textbox", { name: "Motivo" })).toBeInTheDocument();
		expect(button("Atrás")).toBeInTheDocument();
		await userEvent.click(button("Reject"));
		expect(screen.getByText("Rechazado")).toBeInTheDocument();
		rerender(<Confirmation requestId="2" title="Run?" risk="high" labels={{ highRisk: "" }} />);
		expect(screen.queryByText("This can't be undone")).toBeNull();
	});

	it("does not take focus for a decision made elsewhere", () => {
		const { rerender } = render(<Confirmation title="Run?" state="pending" />);
		rerender(<Confirmation title="Run?" state="rejected" />);
		expect(document.body).toHaveFocus();
	});

	it("warns in words when the risk is high", () => {
		const { rerender } = render(<Confirmation title="Run?" />);
		expect(screen.queryByText("This can't be undone")).toBeNull();
		rerender(<Confirmation title="Run?" risk="high" />);
		expect(screen.getByText("This can't be undone")).toBeInTheDocument();
	});

	it("forwards ref and className", () => {
		const ref = createRef<HTMLDivElement>();
		render(<Confirmation ref={ref} className="mine" title="Run?" />);
		expect(ref.current).toHaveClass("mine");
	});
});
