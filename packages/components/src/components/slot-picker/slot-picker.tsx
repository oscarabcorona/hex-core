"use client";

import * as React from "react";
import { DateFormInput, isoDay } from "../../_shared/date-control.js";
import { moveRadioInRtl } from "../../_shared/move-radio-in-rtl.js";
import { useControllable } from "../../_shared/use-controllable.js";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { useMergedRef } from "../../_shared/use-merged-ref.js";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { Empty } from "../../primitives/empty/empty.js";
import { Skeleton } from "../../primitives/skeleton/skeleton.js";

/** One time that can be chosen. */
export interface SlotPickerSlot {
	/** Stable unique id. It is the value of the picker. */
	id: string;
	/** When the slot starts. */
	start: Date;
	/** When the slot ends. Shown when given. */
	end?: Date;
	/** `few` can be chosen and says so; `taken` cannot. Defaults to `free`. */
	state?: "free" | "few" | "taken";
	/** Places left, shown when the state is `few`. */
	left?: number;
}

/** Every visible or spoken text that `Intl` cannot supply. */
export interface SlotPickerLabels {
	/** Name of the group of times, when no `aria-label` is given. */
	times: string;
	/** Heading of the times before 12:00. */
	morning: string;
	/** Heading of the times from 12:00. */
	afternoon: string;
	/** Heading of the times from 17:00. */
	evening: string;
	/** Under a taken slot. */
	taken: string;
	/** Under a slot with few places. The number is missing when the slot has no `left`. */
	few: (left: number | undefined) => string;
	/** Warning that chosen times were taken by someone else. */
	lost: (times: string, count: number) => string;
	/** Shown when the form is sent without a required time. */
	required: string;
	/** Heading when no time is free. */
	emptyTitle: string;
	/** Text when no time is free. */
	emptyDescription: string;
	/** Button of the empty state. */
	nextFree: string;
	/** Read while the times load. */
	loading: string;
	/** Read when the times have loaded. */
	loaded: (free: number) => string;
	/** Shown when the times are in another time zone than the person's own. */
	timeZone: (zone: string) => string;
}

interface SlotPickerBaseProps {
	/** The times of one day, in any order. */
	slots: readonly SlotPickerSlot[];
	/**
	 * The day the slots are of. Pass it when the person can change the day: it tells
	 * a chosen time that was taken from one that belongs to another day.
	 */
	day?: Date;
	/** `day-part` for morning, afternoon and evening, `none`, or a function that gives the heading of a slot. */
	groupBy?: "day-part" | "none" | ((slot: SlotPickerSlot) => string);
	/** Show placeholders instead of the slots. Leave it off for a refresh in the background. */
	loading?: boolean;
	/** Called by the button of the empty state. Without it there is no button. */
	onNextFree?: () => void;
	/** IANA time zone the times are shown in, such as `Europe/Madrid`. The person's own when omitted. */
	timeZone?: string;
	/** BCP 47 locale for times. */
	locale?: string;
	/** Clock style. Follows `locale` when omitted. */
	hourCycle?: "h12" | "h23";
	/** Form field name. The ids of the chosen slots are submitted under it. */
	name?: string;
	/** Disable every slot. */
	disabled?: boolean;
	/** Translations for the texts. */
	labels?: Partial<SlotPickerLabels>;
	/** Extra class names on the frame. */
	className?: string;
	/** Ref to the frame. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Name of the group of times. */
	"aria-label"?: string;
	/** Id of a heading that names the group of times. */
	"aria-labelledby"?: string;
}

interface SlotPickerSingleProps extends SlotPickerBaseProps {
	/** Let the person choose several times. */
	multiple?: false;
	/** Controlled id of the chosen slot. Pass `null` for none. */
	value?: string | null;
	/** Id of the slot chosen at first when uncontrolled. */
	defaultValue?: string | null;
	/** Called with the id of the chosen slot, and the slot. */
	onValueChange?: (id: string, slot: SlotPickerSlot) => void;
	/**
	 * Require a time before the surrounding form can be submitted, with or without a
	 * `name`. A chosen time counts while it is shown and still free.
	 */
	required?: boolean;
}

interface SlotPickerMultipleProps extends SlotPickerBaseProps {
	/** Let the person choose several times. */
	multiple: true;
	/** Controlled ids of the chosen slots. */
	value?: readonly string[];
	/** Ids of the slots chosen at first when uncontrolled. */
	defaultValue?: readonly string[];
	/** Called with the ids of every chosen slot. */
	onValueChange?: (ids: string[]) => void;
	/** Only for one time. */
	required?: undefined;
}

/** Props for {@link SlotPicker}. */
export type SlotPickerProps = SlotPickerSingleProps | SlotPickerMultipleProps;

const DEFAULT_LABELS: SlotPickerLabels = {
	times: "Times",
	morning: "Morning",
	afternoon: "Afternoon",
	evening: "Evening",
	taken: "Taken",
	few: (left) => (left === undefined ? "Few left" : `${left} left`),
	lost: (times, count) =>
		count === 1
			? `${times} was just taken. Please choose another time.`
			: `${times} were just taken. Please choose other times.`,
	required: "Please choose a time.",
	emptyTitle: "No free times on this day",
	emptyDescription: "Another day may still have room.",
	nextFree: "Next free day",
	loading: "Loading times",
	loaded: (free) => (free === 1 ? "1 free time" : `${free} free times`),
	timeZone: (zone) => `Times are in ${zone}.`,
};

/** The radios or checkboxes, and not the hidden field that holds the form. */
const SLOT_INPUTS = "input:not([aria-hidden])";

/** What can take the focus in the picker. */
const USABLE = `${SLOT_INPUTS}:enabled, button:enabled`;

const subscribeToNothing = () => () => {};

/**
 * Read a value as a list of ids.
 * @returns The ids, or undefined when there is no value to read
 */
function toIds(value: string | readonly string[] | null | undefined): readonly string[] | undefined {
	if (value === undefined) return undefined;
	if (value === null) return [];
	return typeof value === "string" ? [value] : value;
}

/**
 * Time texts for one locale, clock style and time zone.
 * @returns One function per text
 */
function createFormat(locale: string, hourCycle: "h12" | "h23" | undefined, timeZone: string | undefined) {
	const formatter = (options: Intl.DateTimeFormatOptions) => {
		const intl = new Intl.DateTimeFormat(locale, { calendar: "gregory", timeZone, hourCycle, ...options });
		// Runtimes disagree on the space before AM / PM; a plain one keeps server and
		// browser markup equal.
		return (date: Date) => intl.format(date).replace(/[\u202f\u00a0]/g, " ");
	};
	const zone = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: "long" });
	const fields = (inZone: string | undefined) => {
		const intl = new Intl.DateTimeFormat("en-US", {
			calendar: "gregory",
			numberingSystem: "latn",
			timeZone: inZone,
			hourCycle: "h23",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
		});
		return (date: Date) => {
			const read = (type: Intl.DateTimeFormatPartTypes) =>
				intl.formatToParts(date).find((part) => part.type === type)?.value ?? "";
			return {
				/** Calendar day as `YYYY-MM-DD`. */
				day: `${read("year").padStart(4, "0")}-${read("month")}-${read("day")}`,
				hour: Number(read("hour")),
				minute: read("minute"),
			};
		};
	};
	// Minutes a clock in the zone shown is ahead of UTC.
	const offset = (date: Date) => {
		const { day, hour, minute } = shown(date);
		return Date.parse(`${day}T00:00:00Z`) / 60_000 + hour * 60 + Number(minute) - Math.floor(date.getTime() / 60_000);
	};
	const list = new Intl.ListFormat(locale, { type: "conjunction" });
	const own = fields(undefined);
	const shown = fields(timeZone);
	return {
		time: formatter({ timeStyle: "short" }),
		timeWithZone: formatter({ hour: "numeric", minute: "2-digit", timeZoneName: "short" }),
		zone: (date: Date) =>
			zone.formatToParts(date).find((part) => part.type === "timeZoneName")?.value ?? timeZone ?? "",
		list: (texts: string[]) => list.format(texts),
		fields: shown,
		// Whether the clock changes between two moments.
		clockChanges: (start: Date, end: Date) => offset(start) !== offset(end),
		// Whether a clock in the person's own time zone shows something else.
		differs: (date: Date) => {
			const [a, b] = [own(date), shown(date)];
			return a.day !== b.day || a.hour !== b.hour || a.minute !== b.minute;
		},
	};
}

interface SlotOptionProps {
	slot: SlotPickerSlot;
	/** Start, and end when known. */
	time: string;
	/** Line under the time. */
	note: string;
	type: "radio" | "checkbox";
	/** Chosen, and still free. */
	checked: boolean;
	/** Chosen, but taken by someone else since. */
	lost: boolean;
	disabled: boolean;
	required: boolean;
	name: string | undefined;
	/** Name that keeps the radios together when the picker has none. */
	groupName: string;
	onToggle: () => void;
}

/**
 * One time: a native radio or checkbox drawn as a tile.
 * @returns A label around its input
 */
function SlotOption({
	slot,
	time,
	note,
	type,
	checked,
	lost,
	disabled,
	required,
	name,
	groupName,
	onToggle,
}: SlotOptionProps) {
	const taken = slot.state === "taken";
	return (
		<label
			data-lost={lost || undefined}
			className={cn(
				"relative flex min-h-[var(--control-height-lg,2.75rem)] flex-col items-center justify-center rounded-md border border-input bg-background px-[var(--space-2,0.5rem)] py-[var(--space-1,0.25rem)] text-center text-sm font-medium tabular-nums",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
				"forced-colors:has-[:focus-visible]:[outline:2px_solid_CanvasText] forced-colors:has-[:focus-visible]:outline-offset-2",
				disabled
					? "cursor-not-allowed"
					: "cursor-pointer shadow-xs hover:bg-accent hover:text-accent-foreground active:scale-[0.98] motion-reduce:active:scale-100",
				(taken || disabled) && "border-dashed bg-muted/40 text-muted-foreground shadow-none",
				checked &&
					"border-solid border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground forced-colors:forced-color-adjust-none forced-colors:!bg-[Highlight] forced-colors:!text-[HighlightText]",
				lost && "border-solid border-destructive",
			)}
		>
			<input
				type={type}
				className="sr-only"
				// A lost time must not be submitted.
				name={lost ? undefined : (name ?? groupName)}
				// Pointing `form` at no real form keeps an unnamed picker out of the form's data.
				form={name ? undefined : groupName}
				value={slot.id}
				// A lost checkbox stays checked, to be unchecked. A lost radio would meet
				// `required` with nothing to submit, and take the group's only tab stop.
				checked={checked || (lost && type === "checkbox")}
				disabled={disabled}
				required={required}
				aria-label={note ? `${time}, ${note}` : time}
				onChange={onToggle}
			/>
			<span aria-hidden="true" className={cn(taken && "line-through")}>
				{time}
			</span>
			{note ? (
				<span aria-hidden="true" className="text-xs font-normal leading-4">
					{note}
				</span>
			) : null}
		</label>
	);
}

/**
 * The free times of one day, to choose one or several from.
 *
 * One time is a radio group and several are checkboxes, both native. A chosen
 * time that is taken meanwhile stays on screen with a warning, and `value` is
 * left alone until the person chooses again.
 *
 * Without `timeZone` the server cannot know the times to show, so its markup
 * holds placeholders.
 * @returns Groups of times, an empty state or placeholders.
 * @example
 * ```tsx
 * <SlotPicker
 *   day={day}
 *   slots={[
 *     { id: "a", start: new Date(2026, 11, 24, 9) },
 *     { id: "b", start: new Date(2026, 11, 24, 10), state: "few", left: 2 },
 *     { id: "c", start: new Date(2026, 11, 24, 14), state: "taken" },
 *   ]}
 *   value={slotId}
 *   onValueChange={setSlotId}
 *   onNextFree={goToNextFreeDay}
 * />
 * ```
 */
export function SlotPicker(props: SlotPickerProps) {
	const {
		slots,
		day,
		groupBy = "day-part",
		loading: loadingProp = false,
		onNextFree,
		timeZone,
		locale = "en-US",
		hourCycle,
		name,
		disabled = false,
		required = false,
		multiple = false,
		value: valueProp,
		defaultValue,
		labels: labelOverrides,
		className,
		ref,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
	} = props;
	const hydrated = React.useSyncExternalStore(
		subscribeToNothing,
		() => true,
		() => false,
	);
	const loading = loadingProp || (!hydrated && timeZone === undefined);
	const labels = { ...DEFAULT_LABELS, ...labelOverrides };
	const format = React.useMemo(
		() => createFormat(locale, hourCycle, timeZone),
		[locale, hourCycle, timeZone],
	);
	const [chosen, setChosen] = useControllable<readonly string[]>(toIds(valueProp), toIds(defaultValue) ?? []);

	const rootRef = React.useRef<HTMLDivElement>(null);
	const setRoot = useMergedRef(rootRef, ref);
	const lostId = React.useId();
	const groupName = React.useId();
	const headingId = React.useId();
	/** Whether the form was sent without a required time. */
	const [asked, setAsked] = React.useState(false);

	// The browser checks whichever inputs it holds as the default, so point those
	// at the slots to show.
	useFormReset(rootRef, () => {
		const target = toIds(valueProp) ?? toIds(defaultValue) ?? [];
		for (const input of rootRef.current?.querySelectorAll<HTMLInputElement>(SLOT_INPUTS) ?? []) {
			const isTaken = shown.some((slot) => slot.id === input.value && slot.state === "taken");
			input.defaultChecked = target.includes(input.value) && (multiple || !isTaken);
		}
		setAsked(false);
		if (valueProp === undefined) setChosen(toIds(defaultValue) ?? []);
	});

	// Chosen slots as last seen, to name one that is gone from `slots`.
	const [seen, setSeen] = React.useState<readonly SlotPickerSlot[]>([]);
	const nextSeen = chosen.flatMap(
		(id) => slots.find((slot) => slot.id === id) ?? seen.find((slot) => slot.id === id) ?? [],
	);
	const isSeen = (slot: SlotPickerSlot, index: number) =>
		slot.id === seen[index]?.id && slot.start.getTime() === seen[index].start.getTime();
	if (nextSeen.length !== seen.length || !nextSeen.every(isSeen)) {
		setSeen(nextSeen);
	}

	const firstSlot = slots[0];
	const dayKey = day ? isoDay(day) : firstSlot && format.fields(firstSlot.start).day;
	const gone = nextSeen.filter(
		(slot) =>
			!slots.some((current) => current.id === slot.id) && format.fields(slot.start).day === dayKey,
	);
	const shown = [...slots, ...gone.map((slot): SlotPickerSlot => ({ ...slot, state: "taken" }))].sort(
		(a, b) => a.start.getTime() - b.start.getTime(),
	);
	const lost = loading ? [] : shown.filter((slot) => slot.state === "taken" && chosen.includes(slot.id));
	const free = shown.filter((slot) => slot.state !== "taken").length;

	const isMet = !loading && shown.some((slot) => slot.state !== "taken" && chosen.includes(slot.id));
	const isMissing = required && !multiple && !disabled && !isMet;
	// Named radios stop the form themselves. Without a name, or without a radio to
	// check, a hidden field does.
	const needsField = isMissing && (name === undefined || loading || free === 0);
	if (asked && !needsField) setAsked(false);

	/** Focus the chosen time, else the first thing that can be used, else the frame. */
	const focusUsable = () => {
		const root = rootRef.current;
		const target =
			root?.querySelector<HTMLElement>(`${SLOT_INPUTS}:checked:enabled`) ?? root?.querySelector<HTMLElement>(USABLE);
		(target ?? root)?.focus();
	};

	// Say how many times there are, but only when loading ends: a background
	// refresh every few seconds must not talk.
	const [wasLoading, setWasLoading] = React.useState(loadingProp);
	const [loadedText, setLoadedText] = React.useState("");
	if (wasLoading !== loadingProp) {
		setWasLoading(loadingProp);
		setLoadedText(loadingProp ? "" : free > 0 ? labels.loaded(free) : labels.emptyTitle);
	}

	const focusTimes = React.useRef(false);
	React.useEffect(() => {
		if (!focusTimes.current || loading) return;
		const active = document.activeElement;
		if (active && active !== document.body && active !== rootRef.current) {
			// Still on the button, or the person has gone elsewhere.
			if (!rootRef.current?.contains(active) || active instanceof HTMLInputElement) focusTimes.current = false;
			return;
		}
		if (!rootRef.current?.querySelector(USABLE)) return;
		focusTimes.current = false;
		focusUsable();
	});

	// When the clock goes back, an hour comes twice. The time zone tells them apart.
	const startsByTime = new Map<string, Set<number>>();
	for (const { start } of shown) {
		const text = format.time(start);
		startsByTime.set(text, (startsByTime.get(text) ?? new Set()).add(start.getTime()));
	}
	const spansChange = (slot: SlotPickerSlot) => slot.end !== undefined && format.clockChanges(slot.start, slot.end);
	const startText = (slot: SlotPickerSlot) => {
		const text = format.time(slot.start);
		const isTwice = (startsByTime.get(text)?.size ?? 0) > 1;
		return isTwice || spansChange(slot) ? format.timeWithZone(slot.start) : text;
	};
	const timeText = (slot: SlotPickerSlot) => {
		if (!slot.end) return startText(slot);
		return `${startText(slot)} – ${spansChange(slot) ? format.timeWithZone(slot.end) : format.time(slot.end)}`;
	};

	const headingOf = (slot: SlotPickerSlot) => {
		if (groupBy === "none") return "";
		if (typeof groupBy === "function") return groupBy(slot);
		const { hour } = format.fields(slot.start);
		if (hour < 12) return labels.morning;
		return hour < 17 ? labels.afternoon : labels.evening;
	};
	const groups = new Map<string, SlotPickerSlot[]>();
	for (const slot of shown) {
		const heading = headingOf(slot);
		const group = groups.get(heading);
		if (group) group.push(slot);
		else groups.set(heading, [slot]);
	}

	/** Leave a checkbox that is about to be disabled, for the nearest one that can be used. */
	const leave = (id: string) => {
		const root = rootRef.current;
		const inputs = [...(root?.querySelectorAll<HTMLInputElement>(`${SLOT_INPUTS}:enabled`) ?? [])];
		const index = inputs.findIndex((input) => input.value === id);
		if (index === -1 || inputs[index] !== document.activeElement) return;
		const target = inputs[index + 1] ?? inputs[index - 1] ?? root?.querySelector<HTMLElement>("button:enabled");
		(target ?? root)?.focus();
	};

	const toggle = (slot: SlotPickerSlot) => {
		if (props.multiple) {
			if (slot.state === "taken") leave(slot.id);
			const next = chosen.includes(slot.id)
				? chosen.filter((id) => id !== slot.id)
				: [...chosen, slot.id];
			setChosen(next);
			props.onValueChange?.(next);
		} else {
			setChosen([slot.id]);
			props.onValueChange?.(slot.id, slot);
		}
	};

	// Checkboxes each have a tab stop; the arrow keys save walking through all of them.
	const moveCheckbox = (event: React.KeyboardEvent<HTMLElement>) => {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const { currentTarget, target, key } = event;
		if (!(target instanceof HTMLInputElement)) return;
		const forward = getComputedStyle(currentTarget).direction === "rtl" ? -1 : 1;
		let step: number;
		if (key === "ArrowDown") step = 1;
		else if (key === "ArrowUp") step = -1;
		else if (key === "ArrowRight") step = forward;
		else if (key === "ArrowLeft") step = -forward;
		else return;
		event.preventDefault();
		const inputs = [...currentTarget.querySelectorAll<HTMLInputElement>("input:enabled")];
		inputs[(inputs.indexOf(target) + step + inputs.length) % inputs.length]?.focus();
	};

	const columns = {
		gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${shown.some((slot) => slot.end) ? "10rem" : "5.5rem"}), 1fr))`,
	};
	const showsList = free > 0 || lost.length > 0;
	const zoneSlot = timeZone && hydrated && !loading ? shown.find((slot) => format.differs(slot.start)) : undefined;

	return (
		<div
			ref={setRoot}
			// Takes the focus when nothing in it can: while loading, or on a full day.
			tabIndex={-1}
			aria-busy={loading || undefined}
			className={cn("relative grid w-full min-w-0 gap-[var(--space-4,1rem)] text-foreground", className)}
		>
			<p role="status" className="sr-only">
				{loadingProp ? labels.loading : loadedText}
			</p>
			{zoneSlot ? (
				<p className="text-sm text-muted-foreground">{labels.timeZone(format.zone(zoneSlot.start))}</p>
			) : null}
			{/* Always there, so a screen reader hears the text appear. */}
			<p id={lostId} role="alert" className={lost.length > 0 ? "text-sm font-medium text-destructive" : "sr-only"}>
				{lost.length > 0 ? labels.lost(format.list(lost.map(startText)), lost.length) : null}
			</p>
			{asked && lost.length === 0 ? (
				<p role="alert" className="text-sm font-medium text-destructive">
					{labels.required}
				</p>
			) : null}
			{loading ? (
				<div aria-hidden="true" className="grid gap-[var(--space-2,0.5rem)]" style={columns}>
					{Array.from({ length: 9 }, (_, index) => (
						<Skeleton key={index} className="h-[var(--control-height-lg,2.75rem)]" />
					))}
				</div>
			) : null}
			{!loading && free === 0 ? (
				<Empty
					role="group"
					size="sm"
					titleAs="p"
					title={labels.emptyTitle}
					description={labels.emptyDescription}
					action={
						onNextFree ? (
							<Button
								variant="outline"
								onClick={() => {
									// The button goes away with the empty state; the new times take its focus.
									focusTimes.current = true;
									onNextFree();
								}}
							>
								{labels.nextFree}
							</Button>
						) : undefined
					}
				/>
			) : null}
			{!loading && showsList ? (
				<div
					role={multiple ? "group" : "radiogroup"}
					aria-label={ariaLabel ?? (ariaLabelledby ? undefined : labels.times)}
					aria-labelledby={ariaLabelledby}
					aria-describedby={lost.length > 0 ? lostId : undefined}
					aria-required={(!multiple && required) || undefined}
					aria-disabled={disabled || undefined}
					onKeyDown={multiple ? moveCheckbox : moveRadioInRtl}
					className="grid gap-[var(--space-4,1rem)]"
				>
					{[...groups].map(([heading, group], index) => (
						<div
							key={heading}
							role={heading ? "group" : undefined}
							aria-labelledby={heading ? `${headingId}-${index}` : undefined}
							className="grid gap-[var(--space-2,0.5rem)]"
						>
							{heading ? (
								<p id={`${headingId}-${index}`} className="text-sm font-medium text-muted-foreground">
									{heading}
								</p>
							) : null}
							<div className="grid gap-[var(--space-2,0.5rem)]" style={columns}>
								{group.map((slot) => {
									const isChosen = chosen.includes(slot.id);
									const isTaken = slot.state === "taken";
									return (
										<SlotOption
											key={slot.id}
											slot={slot}
											time={timeText(slot)}
											note={isTaken ? labels.taken : slot.state === "few" ? labels.few(slot.left) : ""}
											type={multiple ? "checkbox" : "radio"}
											checked={isChosen && !isTaken}
											lost={isTaken && isChosen}
											// One of several that was taken can still be unchecked.
											disabled={disabled || (isTaken && !(multiple && isChosen))}
											required={!multiple && required}
											name={name}
											groupName={groupName}
											onToggle={() => toggle(slot)}
										/>
									);
								})}
							</div>
						</div>
					))}
				</div>
			) : null}
			{needsField ? (
				<div className="contents" onInvalid={() => setAsked(true)}>
					<DateFormInput
						value=""
						error={labels.required}
						// The browser goes to the field that is wrong. Pass that on to something usable.
						onFocusRequest={focusUsable}
						onReset={() => {}}
					/>
				</div>
			) : null}
		</div>
	);
}
