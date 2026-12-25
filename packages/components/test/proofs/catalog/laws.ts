import type { Law } from "../explore.js";

/** What the laws need to know about the page. */
export interface Reading {
	/** The control with focus: `body` when there is none. */
	focus: string;
	/** Whether focus is inside the component. */
	focusInside: boolean;
	/** What the component holds: values, choices, what is open, and its text. */
	facts: string;
	/** Only its values and choices. */
	values: string;
	/** Whether focus is on a link, which leads away from the page. */
	onLink: boolean;
	/** The controls that take focus when clicked. */
	focusable: string[];
	/** Whether a timer is running, so the page may change on its own. */
	busy: boolean;
	/** Dialogs, menus and lists that are open in front of the page. */
	layers: number;
	/** Whether something modal is open, and whether it has the keyboard. */
	modal: "none" | "has focus" | "lost focus";
	/** What is wrong with the page as it stands, in words. */
	wrong: string[];
	/** Errors and warnings logged since the last reading. */
	logged: string[];
	/** The disabled controls. */
	disabled: string[];
}

/**
 * Where the attributes of an element point to nothing.
 * @param element - An element with ARIA attributes
 * @returns One line for each
 */
function danglingIds(element: Element): string[] {
	return ["aria-labelledby", "aria-describedby", "aria-activedescendant", "aria-errormessage"].flatMap((attribute) =>
		(element.getAttribute(attribute) ?? "")
			.split(/\s+/)
			.filter((id) => id !== "" && !document.getElementById(id))
			.map(() => `${attribute} on ${element.tagName.toLowerCase()} points to nothing`),
	);
}

/** Groups that are one stop for the Tab key, and what moves inside them. */
const ONE_STOP: Readonly<Record<string, string>> = {
	tablist: "[role=tab]",
	radiogroup: "[role=radio]",
	menubar: "[role=menuitem]",
	tree: "[role=treeitem]",
};

/**
 * Find what contradicts itself on the page.
 * @returns One line for each problem
 */
export function contradictions(): string[] {
	const wrong: string[] = [];
	const ids = new Set<string>();
	for (const { id } of document.querySelectorAll("[id]")) {
		if (ids.has(id)) wrong.push("two elements share an id");
		ids.add(id);
	}
	for (const element of document.querySelectorAll("*")) {
		wrong.push(...danglingIds(element));
		const role = element.getAttribute("role") ?? "";
		const now = element.getAttribute("aria-valuenow");
		if (now !== null) {
			const min = Number(element.getAttribute("aria-valuemin") ?? (role === "spinbutton" ? Number.NEGATIVE_INFINITY : 0));
			const max = Number(element.getAttribute("aria-valuemax") ?? (role === "spinbutton" ? Number.POSITIVE_INFINITY : 100));
			if (!(Number(now) >= min && Number(now) <= max)) wrong.push(`a ${role} is at ${now}, outside ${min} to ${max}`);
		}
		const controlled = document.getElementById(element.getAttribute("aria-controls") ?? "");
		if (element.getAttribute("aria-expanded") === "false" && controlled?.matches("[role=dialog], [role=menu], [role=listbox]:not([data-state=closed])")) {
			const shown = getComputedStyle(controlled).display !== "none" && !controlled.closest("[hidden], [inert]");
			if (shown && controlled.querySelector("*")) wrong.push(`a ${role || element.tagName.toLowerCase()} says it is closed while its popup is open`);
		}
		const inside = ONE_STOP[role];
		if (inside) {
			const all = [...element.querySelectorAll(inside)];
			const items = all.filter((item) => !item.matches(":disabled, [aria-disabled=true]"));
			// An item with aria-disabled may still be the stop, so that a screen reader can find it. A browser skips a natively disabled one.
			const stops = all.filter((item) => !item.matches(":disabled") && item.matches("[tabindex='0'], input, button:not([tabindex])"));
			// Radix makes the group itself the stop until something in it has focus.
			const isStop = element.getAttribute("tabindex") === "0" || element.closest("[role=toolbar]") !== null;
			if (items.length > 0 && stops.length === 0 && !isStop) wrong.push(`the keyboard can't reach a ${role}`);
			if (stops.length > 1 && !stops.every((stop) => stop.matches("input"))) wrong.push(`a ${role} takes ${stops.length} Tab stops`);
		}
		if (role === "tablist" && element.querySelectorAll("[role=tab][aria-selected=true]").length > 1) wrong.push("two tabs are selected");
		// A styled radio may keep a native one beside it for the form, so count each kind.
		const chosen = ["[role=radio][aria-checked=true]", "input[type=radio]:checked"].map((radio) => element.querySelectorAll(radio).length);
		if (role === "radiogroup" && Math.max(...chosen) > 1) {
			wrong.push("two radios are chosen");
		}
		// cmdk writes aria-selected on the highlighted option, and aria-checked on the chosen one.
		if (role === "listbox" && element.getAttribute("aria-multiselectable") !== "true" && ["[role=option][aria-checked=true]", "[role=option][aria-selected=true]:not([cmdk-item])"].some((chosen) => element.querySelectorAll(chosen).length > 1)) {
			wrong.push("two options are chosen in a single-choice list");
		}
	}
	return [...new Set(wrong)];
}

/**
 * The laws that every component must obey, whatever it is for.
 * @param escapable - Whether Escape must close what the component opens
 * @returns The laws
 */
export function universalLaws(escapable: boolean): Law<Reading>[] {
	const pressed = (action: string | null) => action?.startsWith("press ") ?? false;
	return [
		{ name: "it never fails or warns", holds: ({ after }) => after.logged.length === 0 },
		{ name: "the page never contradicts itself", holds: ({ after }) => after.wrong.length === 0 },
		{
			name: "a key never drops the keyboard's place",
			holds: ({ before, action, after }) => !before || !pressed(action) || action?.includes("Tab") || (before.onLink && action === "press Enter") || !before.focusInside || after.focus !== "body",
		},
		{
			name: "using a control never leaves the keyboard nowhere",
			holds: ({ before, action, after }) => {
				const used = before?.focusable.find((name) => action === `click ${name}`);
				if (used === undefined || after.focus !== "body") return true;
				// It may decline focus, as long as it is still there and nothing had focus before.
				return before?.focus === "body" && after.focusable.includes(used);
			},
		},
		{
			// A press on it may still close what is open, as a press anywhere outside does.
			name: "a disabled control does nothing",
			holds: ({ before, action, after }) =>
				!before || before.busy || !before.disabled.some((name) => action === `click ${name}`) || after.layers < before.layers || (after.layers === before.layers && before.facts === after.facts),
		},
		{ name: "something modal keeps the keyboard", holds: ({ after }) => after.modal !== "lost focus" },
		{
			name: "Escape closes what is open in front of the page",
			holds: ({ before, action, after }) =>
				!escapable || !before || action !== "press Escape" || before.layers === 0 || !before.focusInside || after.layers < before.layers,
		},
	];
}

/** An option that must stop a component from changing. */
export type Off = "disabled" | "readOnly";

/**
 * What must hold after every action once a component is switched off.
 * @param option - The option that is set
 * @returns The law
 */
export function offLaw(option: Off): Law<Reading> {
	return {
		name: `with \`${option}\` set, nothing changes what it holds`,
		// A read-only control may still open, to show what it holds.
		holds: ({ before, after }) => !before || (option === "disabled" ? before.facts === after.facts && before.layers === after.layers : before.values === after.values),
	};
}

/** Laws about what one component is for, by item. */
export const ITEM_LAWS: Readonly<Record<string, readonly Law<Reading>[]>> = {
	menubar: [
		{
			name: "left and right move from one open menu to the next",
			holds: ({ before, action, after }) =>
				!before || before.layers === 0 || !/^press Arrow(?:Left|Right)$/.test(action ?? "") || !before.focus.startsWith("menu") || after.layers > 0,
		},
	],
};
