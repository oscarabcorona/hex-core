// @vitest-environment node
import * as React from "react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { SegmentedControl } from "./segmented-control.js";

vi.mock("react", async (importOriginal) => ({
	...(await importOriginal<typeof import("react")>()),
	useLayoutEffect: vi.fn(),
}));

// React 18 warns about useLayoutEffect in server rendering.
it("renders on the server without useLayoutEffect", () => {
	expect(renderToString(<SegmentedControl aria-label="Range" />)).toContain("aria-label");
	expect(React.useLayoutEffect).not.toHaveBeenCalled();
});
