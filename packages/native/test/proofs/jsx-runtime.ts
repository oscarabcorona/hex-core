/*
 * Stands in for React's JSX runtime in a proof run, so that options can be
 * forced on to the elements a demo writes. Shipped code goes straight through.
 */

/** A function that creates an element. */
type Create = (type: unknown, props: Record<string, unknown>, key?: unknown) => unknown;

/** The parts of React's runtime used here. */
interface Runtime {
	Fragment: unknown;
	jsx: Create;
	jsxs: Create;
}

const real: Runtime = jest.requireActual("real-jsx-runtime");

let target: unknown = null;
let options: Readonly<Record<string, unknown>> = {};
let first: string | null = null;

/**
 * Force options on to the first element of a component that a demo writes.
 * @param type - The component, or null to leave demos as written
 * @param props - The options
 */
export function force(type: unknown, props: Readonly<Record<string, unknown>>): void {
	target = type;
	options = props;
	first = null;
}

/**
 * Whether the demo had an element to force the options on to.
 * @returns True once one was changed
 */
export function reached(): boolean {
	return first !== null;
}

/**
 * Wrap one of React's functions, to add the forced options when a demo calls it.
 * @param create - React's function
 * @returns The wrapped one
 */
function wrap(create: Create): Create {
	return (type, props, key) => {
		if (target === null || type !== target) return create(type, props, key);
		// The native Babel preset passes no source position, so ask the stack who wrote this.
		const site = /\S+\.demo\.tsx:\d+:\d+/.exec(new Error().stack ?? "")?.[0];
		if (site === undefined) return create(type, props, key);
		first ??= site;
		return create(type, first === site ? { ...props, ...options } : props, key);
	};
}

export const { Fragment } = real;
export const jsx = wrap(real.jsx);
export const jsxs = wrap(real.jsxs);
// NativeWind reads the runtime as a default import.
export default { Fragment, jsx, jsxs };
