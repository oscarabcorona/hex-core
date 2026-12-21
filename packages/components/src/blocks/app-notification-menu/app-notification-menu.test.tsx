import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppNotificationMenu } from "./app-notification-menu.js";

const ENTRIES = [
	{ id: "a", title: "Approve the scope", unread: true, content: <button type="button">Approve</button> },
	{ id: "b", title: "QA finished", href: "/jobs/1", unread: true },
	{ id: "c", title: "Job started", time: "1 h ago" },
];

describe("AppNotificationMenu", () => {
	it("puts the unread count in the button's name", () => {
		render(<AppNotificationMenu notifications={ENTRIES} />);
		expect(screen.getByRole("button", { name: "Notifications, 2 unread" })).toBeInTheDocument();
	});

	it("translates the unread wording", async () => {
		render(<AppNotificationMenu notifications={ENTRIES} label="Avisos" unreadLabel="sin leer" />);
		await userEvent.click(screen.getByRole("button", { name: "Avisos, 2 sin leer" }));
		expect(screen.getByRole("link", { name: /^sin leer:\s*QA finished/ })).toBeInTheDocument();
	});

	it("opens a named panel with text, link and custom entries", async () => {
		render(<AppNotificationMenu notifications={ENTRIES} footer={<a href="/inbox">See all</a>} />);
		await userEvent.click(screen.getByRole("button", { name: /Notifications/ }));
		expect(screen.getByRole("dialog", { name: "Notifications" })).toBeInTheDocument();
		expect(screen.getAllByRole("listitem")).toHaveLength(3);
		expect(screen.getByRole("link", { name: /QA finished/ })).toHaveAttribute("href", "/jobs/1");
		expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "See all" })).toBeInTheDocument();
	});

	it("says so when there is nothing", async () => {
		render(<AppNotificationMenu notifications={[]} />);
		await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
		expect(screen.getByText("Nothing needs you right now.")).toBeInTheDocument();
		expect(screen.queryByRole("list")).toBeNull();
	});
});
