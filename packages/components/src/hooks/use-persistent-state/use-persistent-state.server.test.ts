// @vitest-environment node
import * as React from "react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { usePersistentState } from "./use-persistent-state.js";

it("renders the initial value on a server, without asking for the storage", () => {
	expect(typeof window).toBe("undefined");
	const storage = vi.fn(() => {
		throw new Error("no storage on a server");
	});
	const Show = () => {
		const [value, , status] = usePersistentState("k", "start", { parse: String, storage });
		return `${value} ${status}`;
	};
	expect(renderToString(React.createElement(Show))).toBe("start saved");
	expect(storage).not.toHaveBeenCalled();
});
