import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PreviewCard } from "./preview-card.js";

const base = { image: <img src="/x.png" alt="" />, title: "Warm editorial" };

describe("PreviewCard", () => {
	it("is an article named by its title, with tags and reason", () => {
		render(<PreviewCard {...base} tags={["Food", "Serif"]} reason="Large photos." meta="92% match" />);
		expect(screen.getByRole("article", { name: "Warm editorial" })).toBeInTheDocument();
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
		expect(screen.getByText("Large photos.")).toBeInTheDocument();
		expect(screen.getByText("92% match")).toBeInTheDocument();
	});

	it("has no button without onSelectedChange", () => {
		render(<PreviewCard {...base} />);
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("asks for the next state and shows the current one", async () => {
		const onSelectedChange = vi.fn();
		const { rerender } = render(<PreviewCard {...base} onSelectedChange={onSelectedChange} />);
		const choose = screen.getByRole("button", { name: "Choose Warm editorial" });
		expect(choose).toHaveAttribute("aria-pressed", "false");
		await userEvent.click(choose);
		expect(onSelectedChange).toHaveBeenLastCalledWith(true);
		rerender(<PreviewCard {...base} selected onSelectedChange={onSelectedChange} />);
		const chosen = screen.getByRole("button", { name: "Chosen Warm editorial" });
		expect(chosen).toHaveAttribute("aria-pressed", "true");
		await userEvent.click(chosen);
		expect(onSelectedChange).toHaveBeenLastCalledWith(false);
	});
});
