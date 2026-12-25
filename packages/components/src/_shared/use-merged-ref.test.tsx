import { render } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { type PossibleRef, useMergedRef } from "./use-merged-ref.js";

/** Element with an internal ref and a forwarded one. */
function Box({ own, forwarded }: { own: PossibleRef<HTMLDivElement>; forwarded: PossibleRef<HTMLDivElement> }) {
	return <div ref={useMergedRef(own, forwarded)} data-testid="box" />;
}

describe("useMergedRef", () => {
	it("sets both ref objects and clears them on unmount", () => {
		const own = React.createRef<HTMLDivElement>();
		const forwarded = React.createRef<HTMLDivElement>();
		const { getByTestId, unmount } = render(<Box own={own} forwarded={forwarded} />);
		expect(own.current).toBe(getByTestId("box"));
		expect(forwarded.current).toBe(getByTestId("box"));
		unmount();
		expect(own.current).toBeNull();
		expect(forwarded.current).toBeNull();
	});

	it("calls a callback ref with null when it returned no cleanup", () => {
		const forwarded = vi.fn();
		const { unmount } = render(<Box own={null} forwarded={forwarded} />);
		unmount();
		expect(forwarded).toHaveBeenCalledTimes(2);
		expect(forwarded).toHaveBeenLastCalledWith(null);
	});

	it("runs a returned cleanup instead of calling with null", () => {
		const cleanup = vi.fn();
		const forwarded = vi.fn(() => cleanup);
		const { unmount } = render(<Box own={null} forwarded={forwarded} />);
		unmount();
		expect(forwarded).toHaveBeenCalledTimes(1);
		expect(cleanup).toHaveBeenCalledTimes(1);
	});

	it("moves to a new callback ref", () => {
		const first = vi.fn();
		const second = vi.fn();
		const { rerender } = render(<Box own={null} forwarded={first} />);
		rerender(<Box own={null} forwarded={second} />);
		expect(first).toHaveBeenLastCalledWith(null);
		expect(second).toHaveBeenCalledTimes(1);
	});
});
