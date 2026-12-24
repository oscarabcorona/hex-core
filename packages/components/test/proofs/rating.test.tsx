// @vitest-environment jsdom
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Rating, type RatingProps } from "../../src/primitives/rating/rating.js";
import { explore, type Law } from "./explore.js";
import { record } from "./record.js";

/** What a user can see of a rating. */
interface Reading {
	/** The chosen rating, 0 for none. */
	value: number;
	/** How many radios are checked. */
	checked: number;
	/** How full each star is drawn. */
	fills: number[];
	/** Form resets so far. */
	resets: number;
	/** Whether a star is being previewed. */
	hovering: boolean;
}

const SWITCHES = ["allowHalf", "clearable", "disabled", "readOnly", "required", "controlled"] as const;

/** Every on/off combination, for ratings of one and two stars. */
const CONFIGS = [1, 2].flatMap((max) =>
	Array.from({ length: 2 ** SWITCHES.length }, (_, bits) => {
		const on = (name: (typeof SWITCHES)[number]) => Boolean(bits & (1 << SWITCHES.indexOf(name)));
		return { max, allowHalf: on("allowHalf"), clearable: on("clearable"), disabled: on("disabled"), readOnly: on("readOnly"), required: on("required"), controlled: on("controlled") };
	}),
);

/**
 * Whether a step reset the form, by pointer or by keyboard.
 * @returns True when a reset happened between the two readings
 */
function wasReset(before: Reading | null, after: Reading): boolean {
	return before !== null && before.resets !== after.resets;
}

describe("rating: laws hold after every sequence of actions", () => {
	it.each(CONFIGS)("%o", async ({ controlled, ...config }) => {
		const { max, allowHalf, clearable, disabled, readOnly } = config;
		const start = 1;
		const allowed = Array.from({ length: allowHalf ? max * 2 : max }, (_, i) => (allowHalf ? (i + 1) / 2 : i + 1));
		const frozen = disabled || readOnly;

		const mount = () => {
			let calls: unknown[] = [];
			const props: RatingProps = {
				...config,
				"aria-label": "Quality",
				name: "quality",
				onValueChange: (value) => calls.push(value),
				...(controlled ? { value: start } : { defaultValue: start }),
			};
			const { container } = render(
				<form>
					<Rating {...props} />
					<button type="reset">Reset</button>
				</form>,
			);
			const user = userEvent.setup({ pointerEventsCheck: 0, delay: null });
			let pointerIn = false;
			let resets = 0;
			container.querySelector("form")?.addEventListener("reset", () => (resets += 1));
			const stars = () => [...container.querySelectorAll("[data-slot=symbol]")];
			const targets = () => [...container.querySelectorAll("label")];
			const at = (index: number) => targets()[index] ?? stars()[index];
			const reset = () => container.querySelector("button");
			const press = (key: string) => ({ name: `press ${key}`, run: () => user.keyboard(`{${key}}`) });
			const actions = [
				...allowed.flatMap((step, index) => [
					{
						name: `click ${step}`,
						run: async () => {
							const target = at(index);
							pointerIn = Boolean(target);
							if (target) await user.click(target);
						},
					},
					{
						name: `point at ${step}`,
						run: async () => {
							const target = at(index);
							pointerIn = Boolean(target);
							if (target) await user.hover(target);
						},
					},
				]),
				{
					name: "click Reset",
					run: async () => {
						const target = reset();
						pointerIn = false;
						if (target) await user.click(target);
					},
				},
				{ name: "press Tab", run: () => user.tab() },
				press("ArrowRight"),
				press("ArrowLeft"),
				press("Delete"),
				press(" "),
			];
			const read = (): Reading => {
				const radios = [...container.querySelectorAll<HTMLInputElement>("input[type=radio]")];
				const hidden = container.querySelector<HTMLInputElement>("input[type=hidden]");
				const checked = radios.filter((radio) => radio.checked);
				return {
					value: Number(hidden?.value ?? checked[0]?.value ?? 0),
					checked: checked.length,
					fills: stars().map((star) => Number(star.getAttribute("data-fill"))),
					resets,
					hovering: pointerIn,
				};
			};
			const takeCalls = () => {
				const taken = calls;
				calls = [];
				return taken;
			};
			return { container, subject: { actions, read, takeCalls } };
		};

		const laws: Law<Reading>[] = [
			{ name: "the rating is 0 or one of the offered steps", holds: ({ after }) => after.value === 0 || allowed.includes(after.value) },
			{ name: "at most one step is chosen", holds: ({ after }) => after.checked <= 1 },
			{ name: "every star is between empty and full", holds: ({ after }) => after.fills.length === max && after.fills.every((fill) => fill >= 0 && fill <= 1) },
			{ name: "stars fill from the start, without gaps", holds: ({ after }) => after.fills.every((fill, i) => i === 0 || fill === 0 || after.fills[i - 1] === 1) },
			{ name: "without a pointer on it, the stars show the rating", holds: ({ after }) => after.hovering || after.fills.reduce((sum, fill) => sum + fill, 0) === after.value },
			{ name: "disabled and read-only never change", holds: ({ after, calls }) => !frozen || (after.value === start && calls.length === 0) },
			{ name: "a controlled rating shows its value", holds: ({ after }) => !controlled || after.value === start },
			{ name: "only a clearable rating can go back to 0", holds: ({ after, calls }) => clearable || (after.value !== 0 && !calls.includes(0)) },
			{ name: "one action reports at most one change, to an offered value", holds: ({ calls }) => calls.length <= 1 && calls.every((value) => value === 0 || allowed.some((step) => step === value)) },
			{ name: "every change is reported, except a form reset", holds: ({ before, after, calls }) => !before || wasReset(before, after) || before.value === after.value || calls[0] === after.value },
			{ name: "nothing is reported when nothing changes", holds: ({ before, after, calls }) => controlled || !before || before.value !== after.value || calls.length === 0 },
			{ name: "a form reset returns to the first value", holds: ({ before, after }) => !wasReset(before, after) || after.value === start },
		];
		const result = await explore(mount, laws);
		expect(result.complete).toBe(true);
		record({ component: "rating", kind: "settings", cases: result.steps, what: "every sequence of actions with every combination of its settings" });
	}, 120_000);
});
