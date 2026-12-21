import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApprovalCard } from "./approval-card.js";

describe("ApprovalCard", () => {
	it("shows the request and its facts", () => {
		render(
			<ApprovalCard title="Approve the scope" details={[{ label: "Cost cap", value: "$5.00" }]} onApprove={vi.fn()} />,
		);
		expect(screen.getByRole("article", { name: "Approve the scope" })).toBeInTheDocument();
		expect(screen.getByRole("term")).toHaveTextContent("Cost cap");
		expect(screen.getByRole("definition")).toHaveTextContent("$5.00");
		expect(screen.getByText("Needs your approval")).toBeInTheDocument();
	});

	it("calls onApprove and leaves the status to the caller", async () => {
		const onApprove = vi.fn();
		render(<ApprovalCard title="T" onApprove={onApprove} />);
		await userEvent.click(screen.getByRole("button", { name: "Approve" }));
		expect(onApprove).toHaveBeenCalledOnce();
		expect(screen.getByText("Needs your approval")).toBeInTheDocument();
	});

	it("sends a trimmed note, and never an empty one", async () => {
		const user = userEvent.setup();
		const onRequestChange = vi.fn();
		render(<ApprovalCard title="T" onApprove={vi.fn()} onRequestChange={onRequestChange} />);
		await user.click(screen.getByRole("button", { name: "Ask for a change" }));
		const note = screen.getByRole("textbox", { name: "What should change?" });
		expect(note).toHaveFocus();
		expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
		await user.type(note, "  Add a map ");
		await user.click(screen.getByRole("button", { name: "Send" }));
		expect(onRequestChange).toHaveBeenCalledExactlyOnceWith("Add a map");
	});

	it("goes back to the buttons without sending", async () => {
		const user = userEvent.setup();
		const onRequestChange = vi.fn();
		render(<ApprovalCard title="T" onApprove={vi.fn()} onRequestChange={onRequestChange} />);
		await user.click(screen.getByRole("button", { name: "Ask for a change" }));
		await user.click(screen.getByRole("button", { name: "Back" }));
		expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Ask for a change" })).toHaveFocus();
		expect(onRequestChange).not.toHaveBeenCalled();
	});

	it("does not take focus when it first renders", () => {
		render(<ApprovalCard title="T" onApprove={vi.fn()} onRequestChange={vi.fn()} />);
		expect(document.body).toHaveFocus();
	});

	it("starts clean when an answered request returns to pending", async () => {
		const user = userEvent.setup();
		const card = (status: "pending" | "changes-requested") => (
			<ApprovalCard title="T" status={status} onApprove={vi.fn()} onRequestChange={vi.fn()} />
		);
		const { rerender } = render(card("pending"));
		await user.click(screen.getByRole("button", { name: "Ask for a change" }));
		await user.type(screen.getByRole("textbox"), "Add a map");
		await user.click(screen.getByRole("button", { name: "Send" }));
		rerender(card("changes-requested"));
		rerender(card("pending"));
		expect(screen.queryByRole("textbox")).toBeNull();
		await user.click(screen.getByRole("button", { name: "Ask for a change" }));
		expect(screen.getByRole("textbox")).toHaveValue("");
	});

	it("disables both answers while busy", () => {
		render(<ApprovalCard title="T" busy onApprove={vi.fn()} onRequestChange={vi.fn()} />);
		for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
	});

	it("gives focus back when saving fails", async () => {
		const user = userEvent.setup();
		const card = (busy: boolean) => <ApprovalCard title="T" busy={busy} onApprove={vi.fn()} />;
		const { rerender } = render(card(false));
		const approve = screen.getByRole("button", { name: "Approve" });
		await user.click(approve);
		rerender(card(true));
		// Browsers drop focus from a disabled button; jsdom does not, so move it
		// to an element that goes away.
		const gone = document.body.appendChild(document.createElement("button"));
		gone.focus();
		gone.remove();
		expect(document.body).toHaveFocus();
		rerender(card(false));
		expect(approve).toHaveFocus();
	});

	it("does not steal focus when saving ends and the person has moved on", async () => {
		const user = userEvent.setup();
		const page = (busy: boolean) => (
			<>
				<ApprovalCard title="T" busy={busy} onApprove={vi.fn()} />
				<button type="button">Elsewhere</button>
			</>
		);
		const { rerender } = render(page(false));
		await user.click(screen.getByRole("button", { name: "Approve" }));
		rerender(page(true));
		screen.getByRole("button", { name: "Elsewhere" }).focus();
		rerender(page(false));
		expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
	});

	it("removes the buttons once answered", () => {
		render(<ApprovalCard title="T" status="approved" onApprove={vi.fn()} labels={{ approved: "Aprobado" }} />);
		expect(screen.getByText("Aprobado")).toBeInTheDocument();
		expect(screen.queryByRole("button")).toBeNull();
	});
});
