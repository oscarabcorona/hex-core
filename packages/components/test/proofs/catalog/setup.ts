import { Blob as NodeBlob } from "node:buffer";

/*
 * Browser features that jsdom lacks and the catalog uses. Each one does the
 * least that keeps a component running: the proofs assume the browser works,
 * and check what the component does with it.
 */

/** An animation that has already ended. */
class EndedAnimation extends EventTarget {
	currentTime: number | null = 0;
	playbackRate = 1;
	playState: AnimationPlayState = "finished";
	onfinish: (() => void) | null = null;
	oncancel: (() => void) | null = null;
	readonly finished = Promise.resolve(this);
	play(): void {}
	pause(): void {}
	cancel(): void {}
	finish(): void {}
	reverse(): void {}
	commitStyles(): void {}
	persist(): void {}
	updatePlaybackRate(): void {}
}

/** Tell every overlay that the animation it is playing has ended. */
export function endAnimations(): void {
	for (const element of document.querySelectorAll('[class*=":animate-out"], [class*=":animate-in"], [data-vaul-drawer], [data-vaul-overlay]')) {
		const { animationName } = getComputedStyle(element);
		if (!animationName || animationName === "none") continue;
		element.dispatchEvent(Object.assign(new Event("animationend", { bubbles: true }), { animationName }));
	}
}

if (typeof window !== "undefined") {
	// jsdom's Blob has no `stream`, which the code highlighter unpacks itself with.
	Object.defineProperty(globalThis, "Blob", { configurable: true, value: NodeBlob });
	// The classes that hide things, and those that animate an overlay in and out, since no
	// stylesheet is loaded. An overlay stays on the page until its exit animation ends.
	const style = document.createElement("style");
	style.textContent = [
		".hidden{display:none}.invisible{visibility:hidden}",
		'[data-state=open][class*="[state=open]:animate-in"]{animation-name:enter}',
		'[data-state=closed][class*="[state=closed]:animate-out"]{animation-name:exit}',
	].join("");
	const css: { escape?: (text: string) => string } = (globalThis.CSS ??= Object.create(null));
	css.escape ??= (text) => text;
	document.head.append(style);
	Object.defineProperty(Element.prototype, "animate", { configurable: true, value: () => new EndedAnimation() });
	Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => [] });
	Object.defineProperty(window, "matchMedia", {
		configurable: true,
		value: (media: string) =>
			Object.assign(new EventTarget(), { matches: false, media, onchange: null, addListener: () => {}, removeListener: () => {} }),
	});
	// Without layout, everything measures zero, as jsdom's own elements do.
	Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: () => [] });
	Object.defineProperty(Range.prototype, "getBoundingClientRect", { configurable: true, value: () => new DOMRect() });
	globalThis.DOMRect ??= class {
		constructor(
			readonly x = 0,
			readonly y = 0,
			readonly width = 0,
			readonly height = 0,
		) {}
		get left(): number {
			return Math.min(this.x, this.x + this.width);
		}
		get right(): number {
			return Math.max(this.x, this.x + this.width);
		}
		get top(): number {
			return Math.min(this.y, this.y + this.height);
		}
		get bottom(): number {
			return Math.max(this.y, this.y + this.height);
		}
		toJSON(): unknown {
			return { ...this };
		}
		static fromRect({ x, y, width, height }: DOMRectInit = {}): DOMRect {
			return new DOMRect(x, y, width, height);
		}
	};
	Object.defineProperty(HTMLElement.prototype, "inert", {
		configurable: true,
		get(this: HTMLElement) {
			return this.hasAttribute("inert");
		},
		set(this: HTMLElement, value: unknown) {
			this.toggleAttribute("inert", Boolean(value));
		},
	});
	globalThis.IntersectionObserver ??= class {
		readonly root = null;
		readonly rootMargin = "0px";
		readonly scrollMargin = "0px";
		readonly thresholds = [0];
		observe(): void {}
		unobserve(): void {}
		disconnect(): void {}
		takeRecords(): IntersectionObserverEntry[] {
			return [];
		}
	};
}
