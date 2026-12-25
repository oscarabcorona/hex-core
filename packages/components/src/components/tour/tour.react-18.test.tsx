import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { FocusTrapProps } from "../../primitives/focus-trap/focus-trap.js";
import { Tour } from "./tour.js";

// React 18 never hands a `ref` to a function component, so FocusTrap gets none.
vi.mock("../../primitives/focus-trap/focus-trap.js", async (importOriginal) => {
	const { FocusTrap } =
		await importOriginal<typeof import("../../primitives/focus-trap/focus-trap.js")>();
	return {
		FocusTrap: ({ ref: _dropped, ...props }: FocusTrapProps) => <FocusTrap {...props} />,
	};
});

it("shows, places and focuses the card when FocusTrap gets no ref", () => {
	render(<Tour defaultOpen steps={[{ title: "Search" }]} />);
	const card = screen.getByRole("dialog", { name: "Search" });
	expect(card).not.toHaveClass("opacity-0");
	expect(card).toHaveFocus();
});
