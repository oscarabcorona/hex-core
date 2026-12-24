import { act, render } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Bounce } from "../src/components/bounce/bounce.js";
import { CountUp } from "../src/components/count-up/count-up.js";
import { FadeIn } from "../src/components/fade-in/fade-in.js";
import { PageTransition } from "../src/components/page-transition/page-transition.js";
import { Typewriter } from "../src/components/typewriter/typewriter.js";
import { Motion } from "../src/react/Motion.js";
import { Presence } from "../src/react/Presence.js";

describe("server HTML", () => {
	it("contains the children of Presence and PageTransition", () => {
		const presence = renderToString(
			<Presence>
				<Motion.p key="a">hello</Motion.p>
			</Presence>,
		);
		expect(presence).toContain("hello");
		const page = renderToString(
			<PageTransition pageKey="/a">
				<h1>Title</h1>
			</PageTransition>,
		);
		expect(page).toContain("<h1>Title</h1>");
	});

	it("contains the full Typewriter text", () => {
		expect(renderToString(<Typewriter text="Hello world" />)).toContain("Hello world");
	});

	it("marks elements that wait for their entrance, for a noscript rule", () => {
		for (const ui of [<FadeIn key="f">x</FadeIn>, <Bounce key="b">x</Bounce>]) {
			expect(renderToString(ui)).toMatch(/data-hex-motion-hidden=""/);
		}
		expect(renderToString(<Motion.div animate={{ x: 1 }} />)).not.toContain("hidden");
	});

	it("hydrates Bounce for a visitor who prefers reduced motion", async () => {
		const html = renderToString(<Bounce>x</Bounce>);
		vi.spyOn(globalThis, "matchMedia").mockImplementation((query) =>
			Object.assign(new EventTarget(), {
				matches: true,
				media: query,
				onchange: null,
				addListener: () => {},
				removeListener: () => {},
			}),
		);
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const host = document.createElement("div");
		host.innerHTML = html;
		await act(async () => {
			hydrateRoot(host, <Bounce>x</Bounce>);
		});
		expect(error).not.toHaveBeenCalled();
		expect(host.querySelector("div")?.style.opacity).toBe("1");
		vi.restoreAllMocks();
	});

	it("formats CountUp the same in every locale", async () => {
		const Original = Intl.NumberFormat;
		vi.resetModules();
		vi.spyOn(Intl, "NumberFormat").mockImplementation(function (locale, options) {
			return new Original(locale ?? "de-DE", options);
		});
		const fresh = await import("../src/components/count-up/count-up.js");
		vi.restoreAllMocks();
		expect(renderToString(<fresh.CountUp from={1000} to={1000} />)).toContain("1,000");
		expect(render(<CountUp from={1000} to={1000} />).container.textContent).toBe("1,000");
	});
});
