import { describe, expect, it } from "vitest";
import * as hex from "@hex-core/components";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { classesOf, mountMarkup } from "./load.js";

/**
 * Class parity: every class the React component renders must also be on the
 * HTML port, so a change to a web style fails here instead of drifting.
 *
 * Classes that select on Radix state are translated to the selector plain
 * HTML has for the same state (`data-[state=checked]:` is `checked:`), so a
 * change to a checked, active, open or disabled style is caught too. The
 * ones no HTML selector can express are listed in {@link NOT_IN_HTML}. The
 * few classes a port has to write differently are listed per check in
 * `replaced`, each with what stands in for it. A check passes when at least
 * one element matching `htmlSelector` carries every class, so one selector
 * covers every variant in an example.
 */

/** The native selector for each Radix state; the unchecked state is the default. */
const STATE_PREFIX: Readonly<Record<string, string>> = {
	"data-[state=checked]:": "checked:",
	"data-[state=indeterminate]:": "indeterminate:",
	"data-[state=unchecked]:": "",
	"data-[state=active]:": "aria-selected:",
	"data-[state=open]:": "open:",
	"data-[disabled]:": "disabled:",
	"data-[orientation=vertical]:": "aria-[orientation=vertical]:",
	"group-data-[state=checked]:": "peer-checked:",
	"group-data-[state=indeterminate]:": "peer-indeterminate:",
};

/** Radix-state classes with no counterpart in plain HTML, and why. */
const NOT_IN_HTML: ReadonlyArray<{ re: RegExp; why: string }> = [
	{ re: /^data-\[state=closed\]:/, why: "a closed dialog, popover or details is display:none at once, so it has no exit animation" },
	{ re: /^data-\[state=open\]:animate-accordion-down$/, why: "<details> opens without an animated height" },
	{ re: /^\[&\[data-state=open\]>svg\]:/, why: "the chevron carries group-open:rotate-180 itself" },
];

/** A variant in front of the state, which HTML writes the same way. */
const OUTER_VARIANT = /^(?:rtl|forced-colors):/;

/** Matches any selector on a Radix data attribute. */
const RADIX_STATE = /data-\[|data-state/;

/**
 * Translate one React class to the class the port should carry.
 * @param token - A class from the React element
 * @param side - The side the port opens on, for the slide-in direction
 * @returns The native class, or null when plain HTML has no counterpart
 * @throws {Error} When the class selects on a Radix state nobody has mapped
 */
function toNativeClass(token: string, side: string | undefined): string | null {
	if (!RADIX_STATE.test(token)) return token;
	if (NOT_IN_HTML.some(({ re }) => re.test(token))) return null;
	const outer = OUTER_VARIANT.exec(token)?.[0] ?? "";
	const inner = token.slice(outer.length);
	for (const [prefix, native] of Object.entries(STATE_PREFIX)) {
		if (inner.startsWith(prefix)) return outer + native + inner.slice(prefix.length);
	}
	// A port opens on one side; CSS cannot tell when it flipped to another.
	const onSide = /^data-\[side=(\w+)\]:(.+)$/.exec(token);
	if (onSide) return onSide[1] === side ? onSide[2] : null;
	throw new Error(`"${token}" selects on a Radix state with no entry in STATE_PREFIX or NOT_IN_HTML`);
}

interface ParityCheck {
	/** The item's folder in packages/html/src. */
	slug: string;
	/** What the React element is, for the test name. */
	part: string;
	/** The React tree to mount; portals render into document.body. */
	react: () => ReactElement;
	/** Finds the React element whose classes count. */
	reactSelector: string;
	/** The elements in the HTML port, one of which must match. */
	htmlSelector: string;
	/** React classes the port writes differently, with the class that replaces each. */
	replaced?: Readonly<Record<string, string>>;
	/** The side the port opens on, when it is positioned against a trigger. */
	side?: "top" | "bottom";
}

/**
 * CSS cannot know the free height beside a trigger. Half the screen always
 * fits on one side of it, so the panel still flips before it has to scroll.
 */
const HALF_SCREEN = "max-h-[calc(50dvh-2rem)]";

const h = hex;
const CHECKS: ParityCheck[] = [
	...(["default", "destructive", "outline", "secondary", "ghost", "link"] as const).map(
		(variant): ParityCheck => ({
			slug: "button",
			part: `${variant} variant`,
			react: () => <h.Button variant={variant}>x</h.Button>,
			reactSelector: "button",
			htmlSelector: "button",
		}),
	),
	...(["sm", "lg", "icon"] as const).map(
		(size): ParityCheck => ({
			slug: "button",
			part: `${size} size`,
			// The icon button in the port is the outline variant; the size
			// classes are what this check is about.
			react: () => <h.Button size={size} variant={size === "icon" ? "outline" : "default"}>x</h.Button>,
			reactSelector: "button",
			htmlSelector: "button",
		}),
	),
	{ slug: "checkbox", part: "input", react: () => <h.Checkbox />, reactSelector: "button", htmlSelector: "input[type=checkbox]" },
	{ slug: "switch", part: "track", react: () => <h.Switch />, reactSelector: "button", htmlSelector: "input[role=switch]" },
	{
		slug: "switch",
		part: "thumb",
		react: () => <h.Switch />,
		reactSelector: "button > span",
		htmlSelector: "input[role=switch] + span",
		replaced: {
			"checked:translate-x-5": "peer-checked:translate-x-5",
			"rtl:checked:-translate-x-5": "rtl:peer-checked:-translate-x-5",
			"forced-colors:disabled:bg-[GrayText]": "forced-colors:peer-disabled:bg-[GrayText]",
		},
	},
	{
		slug: "checkbox",
		part: "check icon",
		react: () => <h.Checkbox defaultChecked />,
		reactSelector: "button svg",
		htmlSelector: "input[type=checkbox] + svg",
	},
	{
		slug: "select",
		part: "trigger",
		react: () => (
			<h.Select>
				<h.SelectTrigger>
					<h.SelectValue placeholder="x" />
				</h.SelectTrigger>
			</h.Select>
		),
		reactSelector: "button",
		htmlSelector: "select",
		// A native select shows its first option, not a placeholder. And unlike
		// the React button, it makes iOS zoom in when its text is under 16px.
		replaced: { "text-sm": "md:text-sm", "placeholder:text-muted-foreground": "has-[option[value='']:checked]:text-muted-foreground" },
	},
	...[
		["item", "[data-orientation] > div", "details"],
		["trigger", "button", "summary"],
		["content", "[role=region]", "details > div"],
	].map(
		([part, reactSelector, htmlSelector]): ParityCheck => ({
			slug: "accordion",
			part,
			react: () => (
				<h.Accordion type="single" defaultValue="a">
					<h.AccordionItem value="a">
						<h.AccordionTrigger>Q</h.AccordionTrigger>
						<h.AccordionContent>A</h.AccordionContent>
					</h.AccordionItem>
				</h.Accordion>
			),
			reactSelector,
			htmlSelector,
		}),
	),
	{
		slug: "popover",
		part: "content",
		react: () => (
			<h.Popover open>
				<h.PopoverTrigger>x</h.PopoverTrigger>
				<h.PopoverContent>y</h.PopoverContent>
			</h.Popover>
		),
		reactSelector: "[role=dialog]",
		htmlSelector: "[popover]",
		side: "bottom",
		replaced: { "slide-in-from-top-2": "open:slide-in-from-top-2", "max-h-[var(--radix-popover-content-available-height)]": HALF_SCREEN },
	},
	{
		slug: "dialog",
		part: "content",
		react: () => (
			<h.Dialog open>
				<h.DialogContent>
					<h.DialogTitle>t</h.DialogTitle>
					<h.DialogDescription>d</h.DialogDescription>
				</h.DialogContent>
			</h.Dialog>
		),
		reactSelector: "[role=dialog]",
		htmlSelector: "dialog",
		// A closed <dialog> must stay display:none, which an unconditional
		// `grid` would override.
		replaced: { grid: "open:grid" },
	},
	{
		slug: "dialog",
		part: "scroll area",
		react: () => (
			<h.Dialog open>
				<h.DialogContent>
					<h.DialogTitle>t</h.DialogTitle>
					<h.DialogDescription>d</h.DialogDescription>
				</h.DialogContent>
			</h.Dialog>
		),
		reactSelector: "[role=dialog] > div",
		htmlSelector: "dialog > div",
	},
	...[
		["header", "[data-parity=header]", "dialog > div > div"],
		["title", "[role=dialog] h2", "dialog h2"],
		["description", "[role=dialog] p", "dialog h2 + p"],
		["footer", "[data-parity=footer]", "dialog form > div"],
		["close button", "[role=dialog] > button", "dialog > button"],
	].map(
		([part, reactSelector, htmlSelector]): ParityCheck => ({
			slug: "dialog",
			part,
			react: () => (
				<h.Dialog open>
					<h.DialogContent>
						<h.DialogHeader data-parity="header">
							<h.DialogTitle>t</h.DialogTitle>
							<h.DialogDescription>d</h.DialogDescription>
						</h.DialogHeader>
						<h.DialogFooter data-parity="footer">f</h.DialogFooter>
					</h.DialogContent>
				</h.Dialog>
			),
			reactSelector,
			htmlSelector,
		}),
	),
	...[
		["list", "[role=tablist]", "[role=tablist]"],
		["trigger", "[role=tab]", "[role=tab]"],
		["panel", "[role=tabpanel]", "[role=tabpanel]"],
	].map(
		([part, reactSelector, htmlSelector]): ParityCheck => ({
			slug: "tabs",
			part,
			react: () => (
				<h.Tabs defaultValue="a">
					<h.TabsList>
						<h.TabsTrigger value="a">A</h.TabsTrigger>
					</h.TabsList>
					<h.TabsContent value="a">x</h.TabsContent>
				</h.Tabs>
			),
			reactSelector,
			htmlSelector,
		}),
	),
	...[
		["content", "[role=menu]"],
		["label", "[role=menu] > div:first-child"],
		["item", "[role=menuitem]"],
		["separator", "[role=separator]"],
	].map(
		([part, selector]): ParityCheck => ({
			slug: "dropdown-menu",
			part,
			react: () => (
				<h.DropdownMenu open>
					<h.DropdownMenuTrigger>x</h.DropdownMenuTrigger>
					<h.DropdownMenuContent>
						<h.DropdownMenuLabel>l</h.DropdownMenuLabel>
						<h.DropdownMenuItem>a</h.DropdownMenuItem>
						<h.DropdownMenuSeparator />
					</h.DropdownMenuContent>
				</h.DropdownMenu>
			),
			reactSelector: selector,
			htmlSelector: selector,
			side: "bottom",
			replaced: { "slide-in-from-top-2": "open:slide-in-from-top-2", "max-h-[var(--radix-dropdown-menu-content-available-height)]": HALF_SCREEN },
		}),
	),
	{
		slug: "tooltip",
		part: "content",
		react: () => (
			<h.TooltipProvider>
				<h.Tooltip open>
					<h.TooltipTrigger>x</h.TooltipTrigger>
					<h.TooltipContent>tip</h.TooltipContent>
				</h.Tooltip>
			</h.TooltipProvider>
		),
		reactSelector: "[data-side]",
		htmlSelector: "[role=tooltip]",
		side: "top",
		replaced: {
			"max-w-[min(20rem,var(--radix-tooltip-content-available-width))]": "max-w-[min(20rem,calc(100vw-1rem))]",
		},
	},
];

/**
 * Mount a React tree and read one element's classes.
 * @param check - The parity check
 * @returns The element's classes, Radix states translated to native ones
 */
async function reactClasses(check: ParityCheck): Promise<Set<string>> {
	document.body.innerHTML = "";
	const container = document.createElement("div");
	document.body.append(container);
	const root = createRoot(container);
	await act(async () => root.render(check.react()));
	const el = document.querySelector(check.reactSelector);
	if (el === null) throw new Error(`React ${check.slug} ${check.part}: nothing matches ${check.reactSelector}`);
	const classes = classesOf(el);
	await act(async () => root.unmount());
	return new Set([...classes].map((c) => toNativeClass(c, check.side)).filter((c) => c !== null));
}

describe.each(CHECKS)("$slug $part", (check) => {
	it("carries every class the React component renders", async () => {
		const expected = await reactClasses(check);
		expect(expected.size, "the React element has no classes to compare").toBeGreaterThan(0);

		const candidates = [...mountMarkup(check.slug).querySelectorAll(check.htmlSelector)];
		expect(candidates.length, `HTML ${check.slug}: nothing matches ${check.htmlSelector}`).toBeGreaterThan(0);

		// One element in the port must carry them all; report the closest one.
		const misses = candidates.map((el) => {
			const actual = classesOf(el);
			return [...expected].filter((c) => !actual.has(check.replaced?.[c] ?? c));
		});
		const closest = misses.reduce((best, m) => (m.length < best.length ? m : best));
		expect(closest).toEqual([]);
	});
});

describe.each([...new Set(CHECKS.map((c) => c.slug))])("%s markup", (slug) => {
	it("has no class that another on the same element overrides", () => {
		for (const el of mountMarkup(slug).querySelectorAll("[class]")) {
			const written = [...classesOf(el)];
			expect(h.cn(...written).split(" ")).toEqual(written);
		}
	});
});
