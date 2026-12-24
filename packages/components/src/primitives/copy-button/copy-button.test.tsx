import { act, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CopyButton } from "./copy-button.js";

const writeText = vi.fn<(text: string) => Promise<void>>();

/** Click and let the clipboard promise settle. */
async function clickCopy(): Promise<void> {
	await act(async () => {
		fireEvent.click(screen.getByRole("button"));
	});
}

describe("CopyButton", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		writeText.mockReset();
		writeText.mockResolvedValue(undefined);
		vi.stubGlobal("navigator", { clipboard: { writeText } });
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it("names an icon-only button from label and a text button from its children", () => {
		const { rerender } = render(<CopyButton value="x" label="Copy key" />);
		expect(screen.getByRole("button", { name: "Copy key" })).toBeInTheDocument();
		rerender(<CopyButton value="x">Copy link</CopyButton>);
		expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
	});

	it("copies, announces, then resets after the delay", async () => {
		const onCopied = vi.fn();
		render(<CopyButton value="secret" resetDelay={1000} onCopied={onCopied} />);
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
		await clickCopy();
		expect(writeText).toHaveBeenCalledWith("secret");
		expect(onCopied).toHaveBeenCalledWith("secret");
		expect(screen.getByRole("status")).toHaveTextContent("Copied to clipboard");
		expect(screen.getByRole("button")).toHaveAttribute("data-state", "copied");
		act(() => vi.advanceTimersByTime(999));
		expect(screen.getByRole("button")).toHaveAttribute("data-state", "copied");
		act(() => vi.advanceTimersByTime(1));
		expect(screen.getByRole("button")).toHaveAttribute("data-state", "idle");
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
	});

	it("restarts the timer and re-announces on a second copy", async () => {
		render(<CopyButton value="a" resetDelay={1000} />);
		await clickCopy();
		const first = screen.getByText("Copied to clipboard");
		act(() => vi.advanceTimersByTime(800));
		await clickCopy();
		expect(screen.getByText("Copied to clipboard")).not.toBe(first);
		act(() => vi.advanceTimersByTime(800));
		expect(screen.getByRole("button")).toHaveAttribute("data-state", "copied");
	});

	it("announces a rejected write", async () => {
		const denied = new Error("denied");
		writeText.mockRejectedValue(denied);
		const onCopyError = vi.fn();
		const onCopied = vi.fn();
		render(<CopyButton value="a" onCopyError={onCopyError} onCopied={onCopied} />);
		await clickCopy();
		expect(screen.getByRole("status")).toHaveTextContent("Copy failed");
		expect(onCopyError).toHaveBeenCalledWith(denied);
		expect(onCopied).not.toHaveBeenCalled();
	});

	it("treats a missing clipboard API as a failure", async () => {
		vi.stubGlobal("navigator", {});
		render(<CopyButton value="a" />);
		await clickCopy();
		expect(screen.getByRole("button")).toHaveAttribute("data-state", "error");
	});

	it("does not copy when disabled or when onClick prevents default", async () => {
		const { rerender } = render(<CopyButton value="a" disabled />);
		await clickCopy();
		rerender(<CopyButton value="a" onClick={(event) => event.preventDefault()} />);
		await clickCopy();
		expect(writeText).not.toHaveBeenCalled();
	});

	it("leaves no timer behind on unmount", async () => {
		const { unmount } = render(<CopyButton value="a" />);
		await clickCopy();
		expect(vi.getTimerCount()).toBe(1);
		unmount();
		expect(vi.getTimerCount()).toBe(0);
	});

	it("forwards ref and className", () => {
		const ref = createRef<HTMLButtonElement>();
		render(<CopyButton value="a" ref={ref} className="custom" />);
		expect(ref.current).toBe(screen.getByRole("button"));
		expect(ref.current).toHaveClass("custom");
	});
});
