"use client";

import * as React from "react";
import { readFieldLabel } from "../../_shared/field-label.js";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Popover, PopoverContent, PopoverTrigger } from "../popover/popover.js";

/** One node of a {@link TreeSelect}. */
export interface TreeSelectNode {
	/** Value reported when the node is selected. Unique in the whole tree. */
	value: string;
	/** Text shown in the tree and in the trigger. */
	label: string;
	/** Child nodes. */
	children?: TreeSelectNode[];
	/** Make this node, and everything under it, unselectable. */
	disabled?: boolean;
}

interface TreeSelectBaseProps {
	/** Forwarded ref onto the trigger button. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Root nodes. */
	data: TreeSelectNode[];
	/** Values of the branches that start open. Branches holding the selection always open too. */
	defaultExpanded?: string[];
	/** Text on the trigger when nothing is selected. */
	placeholder?: string;
	/** Text shown when there are no nodes. */
	emptyText?: string;
	/** Form field name. Each selected value is submitted under it. */
	name?: string;
	/** Disable the control. */
	disabled?: boolean;
	/** Require a selection before the surrounding form can be submitted. */
	required?: boolean;
	/** Id of the trigger, for `<Label htmlFor>`. */
	id?: string;
	/** Additional class names on the trigger. */
	className?: string;
	/** Accessible name, when there is no visible label. */
	"aria-label"?: string;
	/** Id of the element that labels the control. */
	"aria-labelledby"?: string;
	/** Id of the element that describes the control. */
	"aria-describedby"?: string;
	/** Mark the value as invalid. */
	"aria-invalid"?: React.AriaAttributes["aria-invalid"];
}

/** Props for a {@link TreeSelect} that holds one value. */
export interface TreeSelectSingleProps extends TreeSelectBaseProps {
	/** Select several nodes with checkboxes. Default `false`. */
	multiple?: false;
	/** Controlled selected value, or `null` when nothing is selected. */
	value?: string | null;
	/** Selected value on first render when uncontrolled. */
	defaultValue?: string | null;
	/** Called with the value the user picks. */
	onValueChange?: (value: string) => void;
	/** Only let nodes without children be selected; branches just open and close. */
	leavesOnly?: boolean;
}

/** Props for a {@link TreeSelect} that holds several values. */
export interface TreeSelectMultipleProps extends TreeSelectBaseProps {
	/** Select several nodes with checkboxes. Checking a branch checks everything under it. */
	multiple: true;
	/** Controlled selected values. Only nodes without children: a branch's state is worked out from them. */
	value?: string[];
	/** Selected values on first render when uncontrolled. */
	defaultValue?: string[];
	/** Called with the new list of selected values, never including a branch. */
	onValueChange?: (value: string[]) => void;
	/** Trigger text for two or more selected values. Default: `3 selected`. */
	formatCount?: (count: number) => string;
}

/** Props for {@link TreeSelect}. `multiple` decides whether values are strings or arrays. */
export type TreeSelectProps = TreeSelectSingleProps | TreeSelectMultipleProps;

type CheckState = boolean | "mixed";

/** A visible row, with what its ARIA attributes need. */
interface TreeRow {
	node: TreeSelectNode;
	level: number;
	position: number;
	siblings: number;
	parent: string | null;
	/** True when the node or any ancestor is disabled. */
	disabled: boolean;
}

/**
 * Turn either value shape into a list; `undefined` means "not provided".
 * @returns The values as a list, or `undefined`
 */
function toList(value: string | string[] | null | undefined): string[] | undefined {
	if (value === undefined) return undefined;
	if (value === null) return [];
	return typeof value === "string" ? [value] : value;
}

/**
 * Whether a node has something to open.
 * @returns True when the node has children
 */
function isBranch(node: TreeSelectNode): boolean {
	return node.children !== undefined && node.children.length > 0;
}

/**
 * Every row the user can see, in order, given the open branches.
 * @returns The visible rows
 */
function flattenRows(
	nodes: TreeSelectNode[],
	expanded: ReadonlySet<string>,
	level = 1,
	parent: string | null = null,
	parentDisabled = false,
): TreeRow[] {
	return nodes.flatMap((node, index) => {
		const disabled = parentDisabled || node.disabled === true;
		const row = { node, level, position: index + 1, siblings: nodes.length, parent, disabled };
		if (!node.children || !expanded.has(node.value)) return [row];
		return [row, ...flattenRows(node.children, expanded, level + 1, node.value, disabled)];
	});
}

/**
 * The nodes without children under a node, itself included.
 * @returns The leaves in tree order
 */
function leavesOf(
	node: TreeSelectNode,
	enabledOnly: boolean,
	parentDisabled = false,
): TreeSelectNode[] {
	const disabled = parentDisabled || node.disabled === true;
	if (!node.children || !isBranch(node)) return enabledOnly && disabled ? [] : [node];
	return node.children.flatMap((child) => leavesOf(child, enabledOnly, disabled));
}

/**
 * Whether all, some or none of the leaves under a node are selected.
 * @returns `true`, `false` or `"mixed"`
 */
function checkStateOf(node: TreeSelectNode, selected: ReadonlySet<string>): CheckState {
	const leaves = leavesOf(node, false);
	const count = leaves.filter((leaf) => selected.has(leaf.value)).length;
	if (count === 0) return false;
	return count === leaves.length ? true : "mixed";
}

/**
 * The nodes from the root down to a value, or `[]` when it is not in the tree.
 * @returns The nodes on the way, root first
 */
function trailTo(nodes: TreeSelectNode[], value: string): TreeSelectNode[] {
	for (const node of nodes) {
		if (node.value === value) return [node];
		const rest = trailTo(node.children ?? [], value);
		if (rest.length > 0) return [node, ...rest];
	}
	return [];
}

/**
 * The picture of a checkbox. The state itself is on the row's `aria-checked`.
 * @returns A decorative box
 */
function CheckMark({ state }: { state: CheckState }) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"inline-flex size-4 shrink-0 items-center justify-center rounded-sm border border-input bg-background shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
				state !== false && "border-primary bg-primary text-primary-foreground",
			)}
		>
			{state === false ? null : (
				<svg
					xmlns="http://www.w3.org/2000/svg"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="3"
					strokeLinecap="round"
					strokeLinejoin="round"
					className="size-3.5"
				>
					<path d={state === true ? "M20 6 9 17l-5-5" : "M5 12h14"} />
				</svg>
			)}
		</span>
	);
}

/**
 * Picks from a hierarchy in a popover: one node, or several with checkboxes
 * where a branch shows whether all, some or none of its children are checked.
 * @example
 * ```tsx
 * <TreeSelect
 *   multiple
 *   aria-label="Teams"
 *   data={[
 *     { value: "eng", label: "Engineering", children: [{ value: "web", label: "Web" }] },
 *   ]}
 *   onValueChange={(teams) => save(teams)}
 * />
 * ```
 * @returns A trigger button that opens the tree in a popover.
 */
export function TreeSelect(props: TreeSelectProps) {
	const {
		ref,
		data,
		defaultExpanded,
		placeholder = "Select…",
		emptyText = "No options.",
		name,
		disabled = false,
		required = false,
		id,
		className,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledBy,
		"aria-describedby": ariaDescribedBy,
		"aria-invalid": ariaInvalid,
	} = props;
	const treeId = React.useId();
	const [innerValue, setInnerValue] = React.useState<string[]>(
		() => toList(props.defaultValue) ?? [],
	);
	const [open, setOpen] = React.useState(false);
	const [expanded, setExpanded] = React.useState<ReadonlySet<string>>(
		() => new Set(defaultExpanded),
	);
	/** Value of the row that holds focus. */
	const [cursorValue, setCursor] = React.useState<string | null>(null);
	const wrapperRef = React.useRef<HTMLSpanElement>(null);
	const cursorRef = React.useRef<HTMLDivElement>(null);
	/** Text of the label tied to the trigger, read when the popover opens. */
	const [fieldLabel, setFieldLabel] = React.useState<string>();
	const typedRef = React.useRef({ text: "", at: 0 });

	const values = toList(props.value) ?? innerValue;
	const selected = new Set(values);
	// Values that are no longer in the tree are not shown, counted or submitted.
	const present = values.filter((value) => trailTo(data, value).length > 0);
	const rows = flattenRows(data, expanded);
	// Nodes can arrive or change while the popover is open, so keep one row focusable.
	const cursor = rows.some((row) => row.node.value === cursorValue)
		? cursorValue
		: (rows[0]?.node.value ?? null);
	const firstValue = present[0];
	const firstLabel =
		firstValue === undefined ? undefined : trailTo(data, firstValue).at(-1)?.label;
	const text =
		props.multiple && present.length > 1
			? (props.formatCount?.(present.length) ?? `${present.length} selected`)
			: firstLabel;

	React.useEffect(() => {
		if (open) cursorRef.current?.focus();
	}, [open, cursor]);

	// A form reset does not reach React state, so go back to the default here.
	useFormReset(wrapperRef, () => {
		setInnerValue(toList(props.defaultValue) ?? []);
		setExpanded(new Set(defaultExpanded));
		setOpen(false);
	});

	const handleOpenChange = (next: boolean) => {
		if (next) {
			typedRef.current.text = "";
			const trails = present.map((value) => trailTo(data, value));
			const ancestors = trails.flatMap((trail) => trail.slice(0, -1).map((node) => node.value));
			setExpanded((current) => new Set([...current, ...ancestors]));
			setCursor(trails[0]?.at(-1)?.value ?? data[0]?.value ?? null);
			setFieldLabel(readFieldLabel(wrapperRef.current?.querySelector("button")));
		}
		setOpen(next);
	};

	const setBranchOpen = (value: string, isOpen: boolean) => {
		const next = new Set(expanded);
		if (isOpen) next.add(value);
		else next.delete(value);
		setExpanded(next);
	};

	const activate = (row: TreeRow) => {
		const { node } = row;
		if (props.multiple) {
			if (row.disabled) return;
			// Disabled leaves keep their state, so they do not count as "still to check".
			const leaves = leavesOf(node, true).map((leaf) => leaf.value);
			if (leaves.length === 0) return;
			const next = leaves.every((leaf) => selected.has(leaf))
				? values.filter((value) => !leaves.includes(value))
				: [...values, ...leaves.filter((leaf) => !selected.has(leaf))];
			setInnerValue(next);
			props.onValueChange?.(next);
			return;
		}
		if (props.leavesOnly && isBranch(node)) {
			setBranchOpen(node.value, !expanded.has(node.value));
			return;
		}
		if (row.disabled) return;
		setInnerValue([node.value]);
		props.onValueChange?.(node.value);
		setOpen(false);
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		const index = rows.findIndex((row) => row.node.value === cursor);
		const row = rows[index];
		if (!row) return;
		const branch = isBranch(row.node);
		const isOpen = expanded.has(row.node.value);
		const focusRow = (target: TreeRow | undefined) => {
			if (target) setCursor(target.node.value);
		};
		const rtl = getComputedStyle(event.currentTarget).direction === "rtl";

		const typed = typedRef.current;
		const isTyping = typed.text !== "" && event.timeStamp - typed.at < 500;

		// A space inside a typed name belongs to the search, so it does not select.
		switch (event.key === " " && isTyping ? "" : event.key) {
			case "ArrowDown":
				focusRow(rows[index + 1]);
				break;
			case "ArrowUp":
				focusRow(rows[index - 1]);
				break;
			case "Home":
				focusRow(rows[0]);
				break;
			case "End":
				focusRow(rows.at(-1));
				break;
			case rtl ? "ArrowLeft" : "ArrowRight":
				if (branch && !isOpen) setBranchOpen(row.node.value, true);
				else if (branch) focusRow(rows[index + 1]);
				break;
			case rtl ? "ArrowRight" : "ArrowLeft":
				if (branch && isOpen) setBranchOpen(row.node.value, false);
				else if (row.parent !== null) setCursor(row.parent);
				break;
			case "Enter":
			case " ":
				activate(row);
				break;
			default: {
				if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
				// Letters typed within half a second build one search text.
				typed.text = isTyping ? typed.text + event.key : event.key;
				typed.at = event.timeStamp;
				const query = typed.text.toLowerCase();
				// A single letter moves on from the current row; more letters may stay on it.
				const from = query.length === 1 ? index + 1 : index;
				const ordered = [...rows.slice(from), ...rows.slice(0, from)];
				focusRow(ordered.find((item) => item.node.label.toLowerCase().startsWith(query)));
			}
		}
		// Any other key, such as an arrow, ends the search text.
		if (event.key.length > 1) typed.text = "";
		event.preventDefault();
	};

	const popupLabel = ariaLabel ?? (ariaLabelledBy ? undefined : (fieldLabel ?? placeholder));

	return (
		<span ref={wrapperRef} className="relative inline-flex max-w-full has-[>button.w-full]:w-full">
			<Popover open={open} onOpenChange={handleOpenChange}>
				<PopoverTrigger asChild>
					<button
						ref={ref}
						id={id}
						type="button"
						role="combobox"
						aria-haspopup="tree"
						aria-expanded={open}
						aria-controls={open ? treeId : undefined}
						aria-label={ariaLabel}
						aria-labelledby={ariaLabelledBy}
						aria-describedby={ariaDescribedBy}
						aria-invalid={ariaInvalid}
						aria-required={required || undefined}
						disabled={disabled}
						onKeyDown={(event) => {
							if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
							event.preventDefault();
							handleOpenChange(true);
						}}
						className={cn(
							"inline-flex h-[var(--control-height-md,2.5rem)] w-64 min-w-0 max-w-full items-center justify-between gap-[var(--gap-sm,0.5rem)] rounded-md border border-input bg-background px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)] text-sm shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
							"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
							"hover:border-ring/30 hover:shadow-md",
							"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
							"disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive",
							text === undefined && "text-muted-foreground",
							className,
						)}
					>
						<span className="truncate">{text ?? placeholder}</span>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
							className="size-4 shrink-0 opacity-60"
							aria-hidden="true"
						>
							<polyline points="6 9 12 15 18 9" />
						</svg>
					</button>
				</PopoverTrigger>
				<PopoverContent
					align="start"
					className="w-auto min-w-64 max-w-[calc(100vw-2rem)] p-0"
					aria-label={popupLabel}
					aria-labelledby={ariaLabelledBy}
					onOpenAutoFocus={(event) => {
						event.preventDefault();
						cursorRef.current?.focus();
					}}
				>
					{rows.length === 0 ? (
						// Takes the focus the tree would have, so that the text is read out.
						<div
							id={treeId}
							ref={cursorRef}
							tabIndex={-1}
							className="p-[var(--space-4,1rem)] text-sm text-muted-foreground outline-none"
						>
							{emptyText}
						</div>
					) : (
						<div
							id={treeId}
							role="tree"
							aria-label={popupLabel}
							aria-labelledby={ariaLabelledBy}
							aria-multiselectable={props.multiple || undefined}
							className="max-h-72 overflow-y-auto p-[var(--space-1,0.25rem)]"
							onKeyDown={handleKeyDown}
						>
							{rows.map((row) => {
								const { node } = row;
								const branch = isBranch(node);
								const isOpen = expanded.has(node.value);
								const isCursor = cursor === node.value;
								const isSelected = !props.multiple && selected.has(node.value);
								const checkState = props.multiple ? checkStateOf(node, selected) : undefined;
								return (
									<div
										key={node.value}
										ref={isCursor ? cursorRef : undefined}
										role="treeitem"
										tabIndex={isCursor ? 0 : -1}
										aria-level={row.level}
										aria-posinset={row.position}
										aria-setsize={row.siblings}
										aria-expanded={branch ? isOpen : undefined}
										aria-checked={checkState}
										aria-selected={props.multiple ? undefined : isSelected}
										aria-disabled={row.disabled || undefined}
										onClick={() => {
											setCursor(node.value);
											activate(row);
										}}
										style={{ paddingInlineStart: `${(row.level - 1) * 1.25 + 0.25}rem` }}
										className={cn(
											"flex min-h-8 cursor-pointer select-none items-center gap-[var(--gap-sm,0.5rem)] rounded-sm py-1 pe-[var(--space-2,0.5rem)] text-sm outline-none",
											"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
											"hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
											"forced-colors:focus-visible:[outline:2px_solid_CanvasText] forced-colors:focus-visible:-outline-offset-2",
											isSelected && "bg-accent font-medium text-accent-foreground",
											row.disabled && "cursor-not-allowed opacity-50 hover:bg-transparent",
										)}
									>
										<span
											aria-hidden="true"
											data-slot="toggle"
											className="inline-flex size-6 shrink-0 items-center justify-center"
											onClick={(event) => {
												if (!branch) return;
												event.stopPropagation();
												setCursor(node.value);
												setBranchOpen(node.value, !isOpen);
											}}
										>
											{branch ? (
												<svg
													xmlns="http://www.w3.org/2000/svg"
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2"
													strokeLinecap="round"
													strokeLinejoin="round"
													className={cn(
														"size-4 transition-transform duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
														isOpen ? "rotate-90" : "rtl:rotate-180",
													)}
												>
													<polyline points="9 6 15 12 9 18" />
												</svg>
											) : null}
										</span>
										{checkState === undefined ? null : <CheckMark state={checkState} />}
										<span className="flex-1 truncate">{node.label}</span>
										{isSelected ? (
											<svg
												xmlns="http://www.w3.org/2000/svg"
												viewBox="0 0 24 24"
												fill="none"
												stroke="currentColor"
												strokeWidth="2"
												strokeLinecap="round"
												strokeLinejoin="round"
												className="size-4 shrink-0"
												aria-hidden="true"
											>
												<polyline points="20 6 9 17 4 12" />
											</svg>
										) : null}
									</div>
								);
							})}
						</div>
					)}
				</PopoverContent>
			</Popover>
			{name
				? present.map((value) => (
						<input key={value} type="hidden" name={name} value={value} disabled={disabled} />
					))
				: null}
			{required && !disabled ? (
				// Gives the browser something to validate; focus goes on to the trigger.
				<input
					required
					tabIndex={-1}
					aria-hidden="true"
					value={present.join(",")}
					onChange={() => {}}
					onFocus={(event) => {
						event.currentTarget.parentElement?.querySelector("button")?.focus();
					}}
					className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-px w-full opacity-0"
				/>
			) : null}
		</span>
	);
}
