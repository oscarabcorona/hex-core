import type { Control, Reading } from "./screen.js";

/** One action, with the screen on each side of it. */
export interface Step {
	/** The screen before, or null right after mounting. */
	before: Reading | null;
	/** What was done, or null right after mounting. */
	action: { kind: "press" | "hold" | "type" | "back" | "force"; control?: Control; text?: string } | null;
	/** The screen after. */
	after: Reading;
}

/** Something that must be true of every step. */
export interface Law {
	/** The law in words. */
	name: string;
	/** What breaks it, or null when it holds. */
	broken: (step: Step) => string | null;
	/** Set when it only holds while the component, not the proof, decides what is on or open. */
	own?: true;
}

/**
 * Give a fault only when a condition fails.
 * @param holds - The condition
 * @param fault - What to say when it fails
 * @returns The fault, or null
 */
const unless = (holds: boolean, fault: string): string | null => (holds ? null : fault);

/**
 * The part of a screen a user can notice, without the errors.
 * @param reading - The screen
 * @returns Equal text for equal screens
 */
const seen = ({ controls, dialogs, text }: Reading): string => JSON.stringify([controls, dialogs, text]);

/**
 * Find a control again after an action: at the same place, or by role and name when things moved.
 * @param control - The control before
 * @param after - The screen after
 * @returns The control now, if it is still there
 */
function sameControl(control: Control, { controls }: Reading): Control | undefined {
	const same = controls.filter(({ role, name }) => role === control.role && name === control.name);
	return same.find(({ index }) => index === control.index) ?? same[0];
}

/** What must be true of every native component, in every state. */
export const LAWS: readonly Law[] = [
	{
		name: "nothing fails or warns",
		broken: ({ after }) => unless(after.complaints.length === 0, after.complaints.join("\n")),
	},
	{
		name: "every control has a name",
		broken: ({ after }) => {
			const bad = after.controls.filter(({ accessible, name }) => accessible && !name);
			return unless(bad.length === 0, JSON.stringify(bad));
		},
	},
	{
		// A label can be tapped too, but nothing happens, so it is only text.
		name: "a control that does something says what kind it is",
		broken: ({ before, action, after }) => {
			const control = action?.control;
			if (!before || !control?.accessible || control.role) return null;
			return unless(seen(before) === seen(after), JSON.stringify(control));
		},
	},
	{
		name: "every control can be reached with VoiceOver",
		broken: ({ after }) => {
			const bad = after.controls.filter(({ accessible, buried }) => accessible && buried);
			return unless(bad.length === 0, JSON.stringify(bad));
		},
	},
	{
		name: "every open dialog has a name",
		broken: ({ after }) => unless(after.dialogs.every(Boolean), JSON.stringify(after.dialogs)),
	},
	{
		name: "a control that can be on or off says which",
		broken: ({ after }) => {
			const bad = after.controls.filter(
				({ role, checked, selected }) => (/^(checkbox|switch|radio)$/.test(role) && checked === null) || (role === "tab" && selected === null),
			);
			return unless(bad.length === 0, JSON.stringify(bad));
		},
	},
	{
		name: "a radio group has at most one choice",
		broken: ({ after }) => {
			const on = after.controls.filter(({ role, checked }) => role === "radio" && checked === true).map(({ group }) => group);
			return unless(new Set(on).size === on.length, JSON.stringify(after.controls));
		},
	},
	{
		name: "a disabled control does nothing",
		broken: ({ before, action, after }) =>
			unless(action?.kind !== "force" || before === null || seen(before) === seen(after), `${JSON.stringify(before)}\n${JSON.stringify(after)}`),
	},
	{
		name: "back closes the open dialog",
		own: true,
		broken: ({ before, action, after }) =>
			unless(action?.kind !== "back" || !before?.dialogs.length || after.dialogs.length < before.dialogs.length, JSON.stringify(after.dialogs)),
	},
	{
		name: "a pressed radio or tab is chosen",
		own: true,
		broken: ({ action, after }) => {
			const control = action?.kind === "press" ? action.control : undefined;
			if (!control || !/^(radio|tab)$/.test(control.role)) return null;
			const now = sameControl(control, after);
			return unless(now?.checked === true || now?.selected === true, JSON.stringify(now));
		},
	},
	{
		name: "a pressed switch, checkbox or disclosure flips",
		own: true,
		broken: ({ action, after }) => {
			const control = action?.kind === "press" ? action.control : undefined;
			if (!control) return null;
			const now = sameControl(control, after);
			if (/^(switch|checkbox)$/.test(control.role)) return unless(now?.checked === !control.checked, JSON.stringify(now));
			// Something that opens an overlay may be covered or gone afterwards.
			return control.expanded === null || !now ? null : unless(now.expanded === !control.expanded, JSON.stringify(now));
		},
	},
	{
		name: "a field holds what was typed",
		broken: ({ action, after }) => {
			if (action?.kind !== "type" || !action.control) return null;
			const { name } = action.control;
			const now = after.controls.find((control) => control.role === "textbox" && control.name === name);
			// A field that keeps its own text has no value to read.
			return unless(!now || now.value === null || now.value === action.text, JSON.stringify(now));
		},
	},
];

/**
 * Find what a component leaves usable while it is disabled.
 * @param off - The screen with `disabled` forced on
 * @returns What is wrong, or null when each of its controls says it is unavailable
 */
export function ignoresDisabled({ controls }: Reading): string | null {
	const inside = controls.filter(({ forced, accessible }) => forced && accessible);
	// The label of a control can be tapped too, but only the control has a role. A component that is just a label has none.
	const withRole = inside.filter(({ role }) => role);
	const own = withRole.length > 0 ? withRole : inside;
	if (own.length === 0) return "`disabled` is set, but the component has no control on the screen";
	const usable = own.filter(({ disabled }) => !disabled);
	return unless(usable.length === 0, `\`disabled\` is set, but these don't say they are unavailable: ${JSON.stringify(usable)}`);
}

/** What must also hold while a component is disabled, whatever is done to the rest of the screen. */
export const STAYS_OFF: Law = {
	name: "with `disabled` set, nothing changes what it holds",
	broken: ({ before, after }) => {
		const held = ({ controls }: Reading) => JSON.stringify(controls.filter(({ forced }) => forced).map(({ role, name, checked, selected, expanded, value, disabled }) => [role, name, checked, selected, expanded, value, disabled]));
		return unless(!before || held(before) === held(after), `${before && held(before)}\n${held(after)}`);
	},
};
