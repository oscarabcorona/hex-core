import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { Lightbox, type LightboxProps, LightboxTrigger } from "./lightbox.js";

const IMAGES = [
	{ src: "/a.png", alt: "Harbor", caption: "The harbor at noon." },
	{ src: "/b.png", alt: "Market" },
	{ src: "/c.png", alt: "Station", thumbnail: "/c-small.png" },
];

/**
 * Render a gallery with one trigger per image.
 * @param props - Props to override
 */
function setup(props: Partial<LightboxProps> = {}): void {
	render(
		<Lightbox images={IMAGES} {...props}>
			{IMAGES.map((image, index) => (
				<LightboxTrigger key={image.src} index={index} />
			))}
		</Lightbox>,
	);
}

/**
 * Read which image is shown at full size.
 * @returns Its alt text
 */
function shown(): string | null {
	return within(screen.getByRole("dialog")).getByRole("img").getAttribute("alt");
}

const button = (name: string) => screen.getByRole("button", { name });

describe("Lightbox", () => {
	it("opens at the image clicked, and returns focus on Escape", async () => {
		const user = userEvent.setup();
		setup();
		const trigger = button("Market");
		await user.click(trigger);
		expect(screen.getByRole("dialog", { name: "Image viewer" })).toHaveFocus();
		expect(shown()).toBe("Market");
		expect(screen.getByRole("status")).toHaveTextContent("Image 2 of 3: Market");
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		await waitFor(() => expect(trigger).toHaveFocus());
	});

	it("describes the dialog with the caption only when there is one", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		setup({ defaultOpen: true });
		expect(screen.getByRole("dialog")).toHaveAccessibleDescription("The harbor at noon.");
		await userEvent.keyboard("{ArrowRight}");
		expect(screen.getByRole("dialog")).not.toHaveAttribute("aria-describedby");
		expect(warn).not.toHaveBeenCalled();
		warn.mockRestore();
	});

	it("pages with the keyboard and stops at the ends", async () => {
		const user = userEvent.setup();
		setup({ defaultOpen: true });
		await user.keyboard("{ArrowLeft}");
		expect(shown()).toBe("Harbor");
		await user.keyboard("{ArrowRight}");
		expect(shown()).toBe("Market");
		await user.keyboard("{End}");
		expect(shown()).toBe("Station");
		await user.keyboard("{ArrowRight}");
		expect(shown()).toBe("Station");
		await user.keyboard("{Home}");
		expect(shown()).toBe("Harbor");
	});

	it("flips the arrows from right to left", async () => {
		setup({ defaultOpen: true });
		screen.getByRole("dialog").style.direction = "rtl";
		await userEvent.keyboard("{ArrowLeft}");
		expect(shown()).toBe("Market");
	});

	it("pages with the buttons, keeps focus at the end, and loops when asked", async () => {
		const user = userEvent.setup();
		setup({ defaultOpen: true, defaultIndex: 1 });
		await user.click(button("Next image"));
		expect(button("Next image")).toHaveAttribute("aria-disabled", "true");
		expect(button("Next image")).toHaveFocus();
		await user.click(button("Previous image"));
		expect(shown()).toBe("Market");
	});

	it("wraps around with loop", async () => {
		setup({ defaultOpen: true, loop: true });
		await userEvent.keyboard("{ArrowLeft}");
		expect(shown()).toBe("Station");
	});

	it("jumps from the thumbnails and marks the current one", async () => {
		setup({ defaultOpen: true });
		const list = screen.getByRole("list", { name: "All images" });
		await userEvent.click(within(list).getByRole("button", { name: "Image 3 of 3: Station" }));
		expect(shown()).toBe("Station");
		expect(within(list).getByRole("button", { current: true })).toHaveAccessibleName(
			"Image 3 of 3: Station",
		);
		expect(list.querySelector("img[src='/c-small.png']")).not.toBeNull();
	});

	it("zooms by button and key, makes the area scrollable, and resets on paging", async () => {
		const user = userEvent.setup();
		setup({ defaultOpen: true });
		const area = () => screen.queryByRole("region", { name: /Enlarged image/ });
		expect(button("Zoom out")).toHaveAttribute("aria-disabled", "true");
		await user.click(button("Zoom in"));
		expect(area()).toHaveAttribute("tabindex", "0");
		await user.keyboard("0");
		expect(area()).toBeNull();
		await user.keyboard("+++++");
		expect(button("Zoom in")).toHaveAttribute("aria-disabled", "true");
		// Inside the enlarged image the arrows scroll instead of paging.
		area()?.focus();
		await user.keyboard("{ArrowRight}");
		expect(shown()).toBe("Harbor");
		await user.click(button("Next image"));
		expect(area()).toBeNull();
	});

	it("toggles zoom on double click", async () => {
		setup({ defaultOpen: true });
		const image = within(screen.getByRole("dialog")).getByRole("img");
		await userEvent.dblClick(image);
		expect(screen.getByRole("region", { name: /Enlarged image/ })).toBeInTheDocument();
	});

	it("keeps the keys working after zooming in and out of the picture", async () => {
		const user = userEvent.setup();
		setup({ defaultOpen: true });
		const image = within(screen.getByRole("dialog")).getByRole("img");
		await user.dblClick(image);
		const stage = screen.getByRole("region", { name: /Enlarged image/ });
		expect(stage).toHaveFocus();
		await user.dblClick(image);
		// Without a tabindex a browser drops focus to the page here.
		expect(stage).toHaveAttribute("tabindex", "-1");
		expect(stage).toHaveFocus();
		await user.keyboard("{ArrowRight}");
		expect(shown()).toBe("Market");
	});

	it("translates the close button, and keeps the counter in order from right to left", async () => {
		setup({ defaultOpen: true, labels: { close: "Cerrar" } });
		expect(screen.getByText("1 / 3")).toHaveAttribute("dir", "ltr");
		expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
		await userEvent.click(button("Cerrar"));
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("pages on a long sideways swipe, not on a short or vertical one", () => {
		setup({ defaultOpen: true });
		const image = within(screen.getByRole("dialog")).getByRole("img");
		const swipe = (from: number, to: number, down = 0): void => {
			const start = { clientX: from, clientY: 100 };
			fireEvent.touchStart(image, { touches: [start], changedTouches: [start] });
			fireEvent.touchEnd(image, { changedTouches: [{ clientX: to, clientY: 100 + down }] });
		};
		swipe(200, 170);
		expect(shown()).toBe("Harbor");
		swipe(200, 140, 280);
		expect(shown()).toBe("Harbor");
		swipe(200, 100, 30);
		expect(shown()).toBe("Market");
	});

	it("reports changes without applying them when controlled", async () => {
		const onIndexChange = vi.fn();
		const onOpenChange = vi.fn();
		setup({ open: true, index: 1, onIndexChange, onOpenChange });
		await userEvent.keyboard("{ArrowRight}");
		expect(onIndexChange).toHaveBeenCalledWith(2);
		expect(shown()).toBe("Market");
		await userEvent.keyboard("{Escape}");
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("hides paging for a single image and renders nothing for none", () => {
		const { rerender } = render(<Lightbox images={IMAGES.slice(0, 1)} defaultOpen />);
		expect(screen.queryByRole("button", { name: "Next image" })).not.toBeInTheDocument();
		expect(screen.queryByRole("list")).not.toBeInTheDocument();
		rerender(<Lightbox images={[]} defaultOpen />);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("forwards the trigger's ref and className, and honors disabled", async () => {
		const ref = createRef<HTMLButtonElement>();
		render(
			<Lightbox images={IMAGES}>
				<LightboxTrigger index={0} ref={ref} className="custom" disabled>
					View photos
				</LightboxTrigger>
			</Lightbox>,
		);
		expect(ref.current).toBe(button("View photos"));
		expect(ref.current).toHaveClass("custom");
		await userEvent.click(button("View photos"));
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});
});
