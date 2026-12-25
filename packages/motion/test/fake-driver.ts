import type { Driver } from "../src/engine/driver.js";
import type { AnimateProps, Transition } from "../src/engine/keyframes.js";

/** One recorded `animate()` call, finished by hand. */
export interface FakeCall {
	element: Element;
	from: AnimateProps;
	to: AnimateProps;
	transition: Transition;
	state: "running" | "paused" | "cancelled" | "finished";
	finish(): void;
}

/**
 * Driver that records its calls and, like WAAPI, rejects `finished` when an
 * animation is cancelled.
 * @returns The driver and the live list of calls.
 */
export function fakeDriver(): { driver: Driver; calls: FakeCall[] } {
	const calls: FakeCall[] = [];
	const driver: Driver = {
		animate(element, from, to, transition) {
			let resolve = () => {};
			let reject = () => {};
			const finished = new Promise<void>((onResolve, onReject) => {
				resolve = onResolve;
				reject = () => onReject(new Error("cancelled"));
			});
			finished.catch(() => undefined);
			const call: FakeCall = {
				element,
				from,
				to,
				transition,
				state: "running",
				finish() {
					call.state = "finished";
					resolve();
				},
			};
			calls.push(call);
			return {
				finished,
				pause: () => {
					if (call.state === "running") call.state = "paused";
				},
				play: () => {
					call.state = "running";
				},
				cancel: () => {
					call.state = "cancelled";
					reject();
				},
				seek: () => {},
			};
		},
	};
	return { driver, calls };
}
