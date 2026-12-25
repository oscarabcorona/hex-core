import { createRequire } from "node:module";
import { injected } from "./inject.js";

/*
 * Stands in for `react/jsx-dev-runtime` in a proof run, so that options can be
 * forced onto the elements a demo writes. Shipped code goes straight through.
 */

/** Where an element is written. */
interface Source {
	fileName: string;
	lineNumber: number;
	columnNumber: number;
}

/** The part of React's runtime used here. */
interface Runtime {
	Fragment: unknown;
	jsxDEV: (type: unknown, props: unknown, key: unknown, isStatic: boolean, source: Source, self: unknown) => unknown;
}

const real: Runtime = createRequire(import.meta.url)("react/jsx-dev-runtime");

export const Fragment = real.Fragment;

/**
 * Create an element, with the forced options when a demo wrote it.
 * @param type - The element's type
 * @param props - Its props
 * @param key - Its key
 * @param isStatic - Whether its children are a fixed list
 * @param source - Where it is written
 * @param self - The `this` value at the call
 * @returns The element
 */
export function jsxDEV(
	type: unknown,
	props: Record<string, unknown>,
	key: unknown,
	isStatic: boolean,
	source: Source,
	self: unknown,
): unknown {
	const demo = source?.fileName.endsWith(".demo.tsx") ?? false;
	const site = demo ? `${source.lineNumber}:${source.columnNumber}` : null;
	return real.jsxDEV(type, injected(type, props, site), key, isStatic, source, self);
}
