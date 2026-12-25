"use client";

import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { Checkbox } from "../../primitives/checkbox/checkbox.js";
import { Input } from "../../primitives/input/input.js";
import { Listbox, ListboxItem } from "../listbox/listbox.js";

/** One item of a {@link TransferList}. */
export interface TransferListItem {
	/** Unique value. */
	value: string;
	/** Text shown and searched. */
	label: string;
	/** Keep the item in the list it is in. */
	disabled?: boolean;
}

/** Every text {@link TransferList} writes or announces, for translation. `list` is a list's title. */
export interface TransferListLabels {
	/** Accessible name of a list's select-all checkbox. */
	selectAll: (list: string) => string;
	/** Accessible name and placeholder of a list's search box. */
	search: (list: string) => string;
	/** Accessible name of the button that moves the ticked items to a list. */
	moveSelected: (list: string) => string;
	/** Accessible name of the button that moves every item to a list. */
	moveAll: (list: string) => string;
	/** Announced after items move to a list. */
	moved: (count: number, list: string) => string;
	/** Text shown in a list with nothing to show. */
	empty: string;
}

const DEFAULT_LABELS: TransferListLabels = {
	selectAll: (list) => `Select all in ${list}`,
	search: (list) => `Search ${list}`,
	moveSelected: (list) => `Move selected to ${list}`,
	moveAll: (list) => `Move all to ${list}`,
	moved: (count, list) => `${count} ${count === 1 ? "item" : "items"} moved to ${list}`,
	empty: "No items",
};

/** Props for {@link TransferList}. */
export interface TransferListProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "children"> {
	/** Forwarded ref onto the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Every item, on either side. */
	items: TransferListItem[];
	/** Controlled values of the items in the second list, in order. */
	value?: string[];
	/** Values in the second list on first render when uncontrolled. */
	defaultValue?: string[];
	/** Called with the new values of the second list after a move. */
	onValueChange?: (value: string[]) => void;
	/** Title of the first list. Default `"Available"`. */
	sourceTitle?: string;
	/** Title of the second list. Default `"Selected"`. */
	targetTitle?: string;
	/** Show a search box above each list. */
	searchable?: boolean;
	/** Form field name. Each value in the second list is submitted under it. */
	name?: string;
	/** Disable the control. */
	disabled?: boolean;
	/** Replacement texts, for translation. */
	labels?: Partial<TransferListLabels>;
}

/**
 * The items a search leaves, ignoring case.
 * @returns The matching items
 */
function filterItems(items: TransferListItem[], query: string): TransferListItem[] {
	const needle = query.trim().toLowerCase();
	return needle === "" ? items : items.filter((item) => item.label.toLowerCase().includes(needle));
}

/**
 * One of the two lists.
 * @returns A titled list with a select-all checkbox
 */
function TransferPanel({
	title,
	items,
	checked,
	onCheckedChange,
	query,
	onQueryChange,
	searchable,
	disabled,
	labels,
}: {
	title: string;
	items: TransferListItem[];
	checked: string[];
	onCheckedChange: (checked: string[]) => void;
	query: string;
	onQueryChange: (query: string) => void;
	searchable: boolean;
	disabled: boolean;
	labels: TransferListLabels;
}) {
	const titleId = React.useId();
	const visible = filterItems(items, query);
	const selectable = visible.filter((item) => !item.disabled).map((item) => item.value);
	const checkedVisible = selectable.filter((value) => checked.includes(value));
	const allChecked = selectable.length > 0 && checkedVisible.length === selectable.length;
	return (
		<div className="flex min-w-0 flex-1 flex-col gap-[var(--space-2,0.5rem)] rounded-lg border border-foreground/[0.08] bg-background p-[var(--space-3,0.75rem)] shadow-sm">
			<div className="flex min-h-6 items-center gap-[var(--gap-sm,0.5rem)] text-sm">
				<Checkbox
					aria-label={labels.selectAll(title)}
					checked={allChecked ? true : checkedVisible.length > 0 ? "indeterminate" : false}
					disabled={disabled || selectable.length === 0}
					onCheckedChange={() => {
						const others = checked.filter((value) => !selectable.includes(value));
						onCheckedChange(allChecked ? others : [...others, ...selectable]);
					}}
				/>
				<span id={titleId} className="flex-1 truncate font-medium">
					{title}
				</span>
				<span className="text-xs tabular-nums text-muted-foreground">
					{checked.length} / {items.length}
				</span>
			</div>
			{searchable ? (
				<Input
					type="search"
					aria-label={labels.search(title)}
					placeholder={labels.search(title)}
					value={query}
					disabled={disabled}
					onChange={(event) => onQueryChange(event.target.value)}
					onKeyDown={(event) => {
						// Searching must not submit the form around the lists.
						if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
					}}
				/>
			) : null}
			{visible.length === 0 ? (
				<p className="flex h-56 items-center justify-center text-sm text-muted-foreground">
					{labels.empty}
				</p>
			) : (
				<Listbox
					multiple
					aria-labelledby={titleId}
					value={checked}
					onValueChange={onCheckedChange}
					disabled={disabled}
					className="h-56 border-0 p-0 shadow-none inset-ring-0"
				>
					{visible.map((item) => (
						<ListboxItem key={item.value} value={item.value} disabled={item.disabled}>
							<span className="truncate">{item.label}</span>
						</ListboxItem>
					))}
				</Listbox>
			)}
		</div>
	);
}

/**
 * A move button. It stays focusable when it has nothing to move, so focus is not lost after a move.
 * @returns An icon button
 */
function MoveButton({
	label,
	idle,
	disabled,
	onMove,
	path,
}: {
	label: string;
	idle: boolean;
	disabled: boolean;
	onMove: () => void;
	path: string;
}) {
	return (
		<Button
			type="button"
			variant="outline"
			size="icon"
			aria-label={label}
			aria-disabled={idle || undefined}
			disabled={disabled}
			className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-background aria-disabled:hover:shadow-sm aria-disabled:active:scale-100"
			onClick={() => {
				if (!idle) onMove();
			}}
		>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
				// The lists stack on small screens, where "next" is down and not across.
				className="max-sm:rotate-90 sm:rtl:rotate-180"
			>
				<path d={path} />
			</svg>
		</Button>
	);
}

/**
 * Two lists with buttons that move items between them, for building a set
 * while seeing what is in it and what is left. Every move is announced.
 * @example
 * ```tsx
 * <TransferList
 *   items={[
 *     { value: "name", label: "Name" },
 *     { value: "email", label: "Email" },
 *   ]}
 *   defaultValue={["name"]}
 *   sourceTitle="Hidden columns"
 *   targetTitle="Visible columns"
 * />
 * ```
 * @returns A labelled pair of multi-select lists.
 */
export function TransferList({
	ref,
	items,
	value: valueProp,
	defaultValue,
	onValueChange,
	sourceTitle = "Available",
	targetTitle = "Selected",
	searchable = false,
	name,
	disabled = false,
	labels: labelsProp,
	className,
	...props
}: TransferListProps) {
	const labels = { ...DEFAULT_LABELS, ...labelsProp };
	const [innerValue, setInnerValue] = React.useState<string[]>(defaultValue ?? []);
	const [checkedSource, setCheckedSource] = React.useState<string[]>([]);
	const [checkedTarget, setCheckedTarget] = React.useState<string[]>([]);
	const [sourceQuery, setSourceQuery] = React.useState("");
	const [targetQuery, setTargetQuery] = React.useState("");
	const [announcement, setAnnouncement] = React.useState({ text: "", count: 0 });
	const statusRef = React.useRef<HTMLSpanElement>(null);
	const value = valueProp ?? innerValue;

	// A form reset does not reach React state, so go back to the default here.
	useFormReset(statusRef, () => {
		setInnerValue(defaultValue ?? []);
		setCheckedSource([]);
		setCheckedTarget([]);
		setSourceQuery("");
		setTargetQuery("");
		setAnnouncement({ text: "", count: 0 });
	});

	const source = items.filter((item) => !value.includes(item.value));
	const target = value.flatMap((entry) => items.find((item) => item.value === entry) ?? []);
	// The owner can move or remove items too, so drop ticks that no longer apply.
	const tickedIn = (list: TransferListItem[], ticks: string[]) =>
		ticks.filter((tick) => list.some((item) => item.value === tick && !item.disabled));
	const sourceTicks = tickedIn(source, checkedSource);
	const targetTicks = tickedIn(target, checkedTarget);

	const movable = (list: TransferListItem[], query: string) =>
		filterItems(list, query)
			.filter((item) => !item.disabled)
			.map((item) => item.value);
	const allSource = movable(source, sourceQuery);
	const allTarget = movable(target, targetQuery);

	const commit = (next: string[], count: number, list: string) => {
		setInnerValue(next);
		setAnnouncement((last) => ({ text: labels.moved(count, list), count: last.count + 1 }));
		onValueChange?.(next);
	};
	const add = (moving: string[]) => {
		// Added in list order, not in the order they were ticked.
		const ordered = source.map((item) => item.value).filter((entry) => moving.includes(entry));
		setCheckedSource(sourceTicks.filter((entry) => !moving.includes(entry)));
		commit([...value, ...ordered], moving.length, targetTitle);
	};
	const remove = (moving: string[]) => {
		setCheckedTarget(targetTicks.filter((entry) => !moving.includes(entry)));
		commit(
			value.filter((entry) => !moving.includes(entry)),
			moving.length,
			sourceTitle,
		);
	};

	return (
		<div
			ref={ref}
			role="group"
			className={cn(
				"flex w-full flex-col items-stretch gap-[var(--space-3,0.75rem)] text-foreground sm:flex-row sm:items-center",
				className,
			)}
			{...props}
		>
			<TransferPanel
				title={sourceTitle}
				items={source}
				checked={sourceTicks}
				onCheckedChange={setCheckedSource}
				query={sourceQuery}
				onQueryChange={setSourceQuery}
				searchable={searchable}
				disabled={disabled}
				labels={labels}
			/>
			<div className="flex shrink-0 justify-center gap-[var(--space-2,0.5rem)] sm:flex-col">
				<MoveButton
					label={labels.moveAll(targetTitle)}
					idle={allSource.length === 0}
					disabled={disabled}
					onMove={() => add(allSource)}
					path="m6 17 5-5-5-5M13 17l5-5-5-5"
				/>
				<MoveButton
					label={labels.moveSelected(targetTitle)}
					idle={sourceTicks.length === 0}
					disabled={disabled}
					onMove={() => add(sourceTicks)}
					path="m9 18 6-6-6-6"
				/>
				<MoveButton
					label={labels.moveSelected(sourceTitle)}
					idle={targetTicks.length === 0}
					disabled={disabled}
					onMove={() => remove(targetTicks)}
					path="m15 18-6-6 6-6"
				/>
				<MoveButton
					label={labels.moveAll(sourceTitle)}
					idle={allTarget.length === 0}
					disabled={disabled}
					onMove={() => remove(allTarget)}
					path="m18 17-5-5 5-5M11 17l-5-5 5-5"
				/>
			</div>
			<TransferPanel
				title={targetTitle}
				items={target}
				checked={targetTicks}
				onCheckedChange={setCheckedTarget}
				query={targetQuery}
				onQueryChange={setTargetQuery}
				searchable={searchable}
				disabled={disabled}
				labels={labels}
			/>
			<span ref={statusRef} aria-live="polite" className="sr-only">
				{/* A new element each time, so that the same text is read out again. */}
				<span key={announcement.count}>{announcement.text}</span>
			</span>
			{name
				? target.map((item) => (
						<input
							key={item.value}
							type="hidden"
							name={name}
							value={item.value}
							disabled={disabled}
						/>
					))
				: null}
		</div>
	);
}
