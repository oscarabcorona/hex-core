import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Image } from "./image.js";

/** Pretend every image has already settled, as after a slow hydration. */
function mockSettled({ width, decodes = true }: { width: number; decodes?: boolean }) {
	vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
	vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(width);
	HTMLImageElement.prototype.decode = () =>
		decodes ? Promise.resolve() : Promise.reject(new Error("EncodingError"));
}

/** Pretend images are still on their way. */
function mockPending() {
	vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
}

const originalDecode = HTMLImageElement.prototype.decode;

describe("Image", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		HTMLImageElement.prototype.decode = originalDecode;
	});

	it("shows the placeholder until the image loads", () => {
		mockPending();
		const onLoad = vi.fn();
		render(<Image src="/a.png" alt="A hill" placeholder="Loading" onLoad={onLoad} />);
		expect(screen.getByText("Loading")).toBeInTheDocument();
		fireEvent.load(screen.getByRole("img", { name: "A hill" }));
		expect(screen.queryByText("Loading")).not.toBeInTheDocument();
		expect(onLoad).toHaveBeenCalledOnce();
	});

	it("keeps the alt text on the fallback when loading fails", () => {
		mockPending();
		const onError = vi.fn();
		render(<Image src="/a.png" alt="A hill" fallback="No photo" onError={onError} />);
		fireEvent.error(screen.getByRole("img", { name: "A hill" }));
		const fallback = screen.getByRole("img", { name: "A hill" });
		expect(fallback.tagName).toBe("SPAN");
		expect(fallback).toHaveTextContent("No photo");
		expect(onError).toHaveBeenCalledOnce();
	});

	it("shows the fallback without a source, hidden when decorative", () => {
		render(<Image alt="" fallback="No photo" />);
		expect(screen.getByText("No photo")).toHaveAttribute("aria-hidden", "true");
		expect(screen.queryByRole("img")).not.toBeInTheDocument();
	});

	it("tries again when the source changes after a failure", () => {
		mockPending();
		const { rerender } = render(<Image src="/a.png" alt="A hill" />);
		fireEvent.error(screen.getByRole("img"));
		rerender(<Image src="/b.png" alt="A hill" />);
		expect(screen.getByRole("img")).toHaveAttribute("src", "/b.png");
	});

	it.each([
		{ name: "loaded", width: 100, decodes: true, expected: "loaded" },
		{ name: "failed", width: 0, decodes: false, expected: "error" },
		{ name: "loaded as an SVG without a size", width: 0, decodes: true, expected: "loaded" },
	])("notices an image that $name before hydration", async ({ width, decodes, expected }) => {
		const element = <Image src="/a.png" alt="A hill" />;
		const container = document.createElement("div");
		container.innerHTML = renderToString(element);
		expect(container.querySelector("img")).toHaveAttribute("src", "/a.png");
		// The server also emits a preload hint before the frame.
		const frame = container.querySelector("[data-status]");
		expect(frame).toHaveAttribute("data-status", "loading");
		mockSettled({ width, decodes });
		const root = await act(async () => hydrateRoot(container, element));
		await waitFor(() => expect(frame).toHaveAttribute("data-status", expected));
		await act(async () => root.unmount());
	});

	it("reserves space from the ratio and applies the fit", () => {
		mockPending();
		const { container } = render(<Image src="/a.png" alt="A hill" ratio={2} fit="contain" />);
		expect(container.firstElementChild).toHaveStyle({ aspectRatio: "2" });
		expect(screen.getByRole("img")).toHaveClass("object-contain");
	});

	it("passes object and callback refs, including cleanup", () => {
		mockPending();
		const object = React.createRef<HTMLImageElement>();
		const cleanup = vi.fn();
		const callback = vi.fn(() => cleanup);
		const { container, unmount } = render(
			<>
				<Image ref={object} src="/a.png" alt="A" className="w-20" imgClassName="blur-sm" />
				<Image ref={callback} src="/b.png" alt="B" />
			</>,
		);
		expect(object.current).toBe(screen.getByRole("img", { name: "A" }));
		expect(object.current).toHaveClass("blur-sm");
		expect(container.firstElementChild).toHaveClass("w-20");
		expect(callback).toHaveBeenCalledWith(screen.getByRole("img", { name: "B" }));
		unmount();
		expect(cleanup).toHaveBeenCalledOnce();
		expect(object.current).toBeNull();
	});
});
