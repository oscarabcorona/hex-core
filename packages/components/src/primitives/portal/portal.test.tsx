import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Portal } from "./portal.js";

describe("Portal", () => {
	it("renders into the body by default and cleans up", () => {
		const { container, unmount } = render(
			<Portal>
				<p>Floating</p>
			</Portal>,
		);
		expect(container).toBeEmptyDOMElement();
		expect(screen.getByText("Floating").parentElement).toBe(document.body);
		unmount();
		expect(screen.queryByText("Floating")).not.toBeInTheDocument();
	});

	it("renders into a ref mounted in the same commit", () => {
		/**
		 * Portal and its container in one commit.
		 * @returns The test tree.
		 */
		function Host() {
			const ref = React.useRef<HTMLDivElement>(null);
			return (
				<>
					<Portal container={ref}>
						<p>Floating</p>
					</Portal>
					<div ref={ref} data-testid="host" />
				</>
			);
		}
		render(<Host />);
		expect(screen.getByTestId("host")).toContainElement(screen.getByText("Floating"));
	});

	it("waits while the container is null, then follows it", () => {
		const target = document.createElement("div");
		document.body.append(target);
		const { rerender } = render(
			<Portal container={null}>
				<p>Floating</p>
			</Portal>,
		);
		expect(screen.queryByText("Floating")).not.toBeInTheDocument();
		rerender(
			<Portal container={target}>
				<p>Floating</p>
			</Portal>,
		);
		expect(target).toContainElement(screen.getByText("Floating"));
		target.remove();
	});

	it("renders in place when disabled", () => {
		const { container } = render(
			<Portal disabled>
				<p>Inline</p>
			</Portal>,
		);
		expect(container).toContainElement(screen.getByText("Inline"));
	});

	it("keeps React events flowing to the parent", async () => {
		const onClick = vi.fn();
		render(
			// The wrapper only listens for the event bubbling through React.
			<div onClick={onClick}>
				<Portal>
					<button type="button">Go</button>
				</Portal>
			</div>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Go" }));
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("hydrates without a mismatch", async () => {
		const app = (
			<main>
				Page
				<Portal>
					<p>Floating</p>
				</Portal>
			</main>
		);
		const host = document.createElement("div");
		host.innerHTML = renderToString(app);
		expect(host).not.toHaveTextContent("Floating");
		document.body.append(host);
		const onRecoverableError = vi.fn();
		const root = await act(async () => hydrateRoot(host, app, { onRecoverableError }));
		expect(onRecoverableError).not.toHaveBeenCalled();
		expect(screen.getByText("Floating").parentElement).toBe(document.body);
		await act(async () => root.unmount());
		host.remove();
	});
});
