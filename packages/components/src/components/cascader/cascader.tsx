"use client";

import * as React from "react";
import { readFieldLabel } from "../../_shared/field-label.js";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Popover, PopoverContent, PopoverTrigger } from "../popover/popover.js";

/** One option of a {@link Cascader}, with its next level in `children`. */
export interface CascaderOption {
	/** Value of this level. Unique among its siblings. */
	value: string;
	/** Text shown in the column and in the trigger. */
	label: string;
	/** Options of the next column. */
	children?: CascaderOption[];
	/** Make this option, and everything under it, unavailable. */
	disabled?: boolean;
}

/** Props for {@link Cascader}. */
export interface CascaderProps {
	/** Forwarded ref onto the trigger button. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Options of the first column. */
	options: CascaderOption[];
	/** Controlled path: one value per level, or `[]` when nothing is selected. */
	value?: string[];
	/** Path on first render when uncontrolled. */
	defaultValue?: string[];
	/** Called with the selected path and the matching options, level by level. */
	onValueChange?: (path: string[], options: CascaderOption[]) => void;
	/** Let the user select an option that has children. By default only the last level can be selected. */
	selectParents?: boolean;
	/** Text on the trigger when nothing is selected. */
	placeholder?: string;
	/** Text between levels on the trigger. Default `" / "`. */
	separator?: string;
	/** Text shown when there are no options. */
	emptyText?: string;
	/** Form field name. The path is submitted as one entry per level, in order. */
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

/**
 * Follow a path through the options.
 * @param options - First level
 * @param path - One value per level
 * @returns The matching options, stopping at the first level that does not match
 */
function resolvePath(options: CascaderOption[], path: string[]): CascaderOption[] {
	const found: CascaderOption[] = [];
	let level: CascaderOption[] | undefined = options;
	for (const value of path) {
		const option: CascaderOption | undefined = level?.find((item) => item.value === value);
		if (!option) break;
		found.push(option);
		level = option.children;
	}
	return found;
}

/**
 * Whether an option opens another column.
 * @returns True when the option has a next level
 */
function hasChildren(option: CascaderOption): boolean {
	return option.children !== undefined && option.children.length > 0;
}

/**
 * Scroll a box just enough to show one of its items. Unlike `scrollIntoView`
 * it leaves the page alone. The box has to be the item's offset parent.
 * @param box - The scrolling element
 * @param item - An element inside it
 */
function scrollInside(box: HTMLElement, item: HTMLElement): void {
	const { offsetLeft: left, offsetTop: top } = item;
	const right = left + item.offsetWidth - box.clientWidth;
	const bottom = top + item.offsetHeight - box.clientHeight;
	box.scrollLeft = Math.min(left, Math.max(box.scrollLeft, right));
	box.scrollTop = Math.min(top, Math.max(box.scrollTop, bottom));
}

/**
 * A chevron that points down, or toward the next column.
 * @returns A decorative icon
 */
function Chevron({ className }: { className?: string }) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={cn("size-4 shrink-0 opacity-60", className)}
			aria-hidden="true"
		>
			<polyline points="6 9 12 15 18 9" />
		</svg>
	);
}

/**
 * Picks one path through nested options, such as country, region and city.
 * Each level opens as a column beside the last one.
 * @example
 * ```tsx
 * <Cascader
 *   aria-label="Location"
 *   options={[
 *     { value: "es", label: "Spain", children: [{ value: "mad", label: "Madrid" }] },
 *   ]}
 *   onValueChange={(path) => save(path)}
 * />
 * ```
 * @returns A trigger button that opens the columns in a popover.
 */
export function Cascader({
	ref,
	options,
	value: valueProp,
	defaultValue,
	onValueChange,
	selectParents = false,
	placeholder = "Select…",
	separator = " / ",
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
}: CascaderProps) {
	const treeId = React.useId();
	const [innerValue, setInnerValue] = React.useState<string[]>(defaultValue ?? []);
	const [open, setOpen] = React.useState(false);
	/** Path of the focused option. It also decides which columns are open. */
	const [cursorPath, setCursor] = React.useState<string[]>([]);
	const wrapperRef = React.useRef<HTMLSpanElement>(null);
	const cursorRef = React.useRef<HTMLDivElement>(null);
	const popupRef = React.useRef<HTMLDivElement>(null);
	/** Text of the label tied to the trigger, read when the popover opens. */
	const [fieldLabel, setFieldLabel] = React.useState<string>();
	const typedRef = React.useRef({ text: "", at: 0 });
	const value = valueProp ?? innerValue;
	const matched = resolvePath(options, value);
	// A path that is no longer in the options is not shown as selected, and not submitted.
	const selected = matched.length === value.length ? matched : [];
	const selectedLabel = selected.map((option) => option.label).join(separator);

	// Options can arrive or change while the popover is open, so keep one of them focusable.
	const first = options.find((option) => !option.disabled) ?? options[0];
	const reached = resolvePath(options, cursorPath);
	const cursorOptions = reached.length > 0 ? reached : first ? [first] : [];
	const cursor = cursorOptions.map((option) => option.value);
	const cursorKey = cursor.join("\u0000");
	const columns = [options];
	for (const option of cursorOptions) {
		if (option.children && hasChildren(option)) columns.push(option.children);
	}

	/** Focus the current option and bring it and its column into view. */
	const showCursor = () => {
		const option = cursorRef.current;
		option?.focus({ preventScroll: true });
		const column = option?.closest<HTMLElement>('[role="group"]');
		if (!option || !column || !popupRef.current) return;
		scrollInside(column, option);
		scrollInside(popupRef.current, column);
	};

	React.useEffect(() => {
		if (open) showCursor();
	}, [open, cursorKey]);

	// A form reset does not reach React state, so go back to the default here.
	useFormReset(wrapperRef, () => {
		setInnerValue(defaultValue ?? []);
		setOpen(false);
	});

	const handleOpenChange = (next: boolean) => {
		if (next) {
			typedRef.current.text = "";
			setCursor(matched.map((option) => option.value));
			setFieldLabel(readFieldLabel(wrapperRef.current?.querySelector("button")));
		}
		setOpen(next);
	};

	const select = (path: string[]) => {
		const chosen = resolvePath(options, path);
		const last = chosen.at(-1);
		if (!last || chosen.some((option) => option.disabled)) return;
		const branch = hasChildren(last);
		if (branch && !selectParents) return;
		setInnerValue(path);
		onValueChange?.(path, chosen);
		if (!branch) setOpen(false);
	};

	/** Open the next column and focus its first available option. */
	const enterChildren = (path: string[]) => {
		const child = resolvePath(options, path).at(-1)?.children?.find((option) => !option.disabled);
		if (child) setCursor([...path, child.value]);
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		const parentPath = cursor.slice(0, -1);
		const column = columns[parentPath.length];
		const current = cursor.at(-1);
		if (!column || current === undefined) return;
		const enabled = column.filter((option) => !option.disabled);
		// Looked up in the whole column, because the current option can be disabled.
		const index = column.findIndex((option) => option.value === current);
		// Every available option from a position on, going round to the ones before it.
		const enabledFrom = (start: number) =>
			[...column.slice(start), ...column.slice(0, start)].filter((option) => !option.disabled);
		const focusOption = (option: CascaderOption | undefined) => {
			if (option) setCursor([...parentPath, option.value]);
		};
		const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
		const option = column[index];

		const typed = typedRef.current;
		const isTyping = typed.text !== "" && event.timeStamp - typed.at < 500;

		// A space inside a typed name belongs to the search, so it does not select.
		switch (event.key === " " && isTyping ? "" : event.key) {
			case "ArrowDown":
				focusOption(enabledFrom(index + 1)[0]);
				break;
			case "ArrowUp":
				focusOption(enabledFrom(index).at(-1));
				break;
			case "Home":
				focusOption(enabled[0]);
				break;
			case "End":
				focusOption(enabled.at(-1));
				break;
			case rtl ? "ArrowLeft" : "ArrowRight":
				enterChildren(cursor);
				break;
			case rtl ? "ArrowRight" : "ArrowLeft":
				if (parentPath.length > 0) setCursor(parentPath);
				break;
			case "Enter":
			case " ":
				select(cursor);
				if (option && !option.disabled && hasChildren(option)) enterChildren(cursor);
				break;
			default: {
				if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
				// Letters typed within half a second build one search text.
				typed.text = isTyping ? typed.text + event.key : event.key;
				typed.at = event.timeStamp;
				const query = typed.text.toLowerCase();
				// A single letter moves on from the current option; more letters may stay on it.
				const from = query.length === 1 ? index + 1 : index;
				focusOption(
					enabledFrom(from).find((item) => item.label.toLowerCase().startsWith(query)),
				);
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
							selected.length === 0 && "text-muted-foreground",
							className,
						)}
					>
						<span className="truncate">{selectedLabel || placeholder}</span>
						<Chevron />
					</button>
				</PopoverTrigger>
				<PopoverContent
					ref={popupRef}
					align="start"
					className="relative w-auto max-w-[calc(100vw-2rem)] overflow-x-auto p-0"
					aria-label={popupLabel}
					aria-labelledby={ariaLabelledBy}
					onOpenAutoFocus={(event) => {
						event.preventDefault();
						showCursor();
					}}
				>
					{options.length === 0 ? (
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
							className="flex"
							onKeyDown={handleKeyDown}
						>
							{columns.map((column, depth) => {
								const columnPath = cursor.slice(0, depth);
								return (
									<div
										key={columnPath.join("\u0000")}
										role="group"
										aria-label={cursorOptions[depth - 1]?.label}
										className="relative max-h-72 min-w-40 shrink-0 overflow-y-auto border-foreground/[0.08] p-[var(--space-1,0.25rem)] [&:not(:first-child)]:border-s"
									>
										{column.map((option, position) => {
											const branch = hasChildren(option);
											const isOnPath = cursor[depth] === option.value;
											const isCursor = isOnPath && depth === cursor.length - 1;
											const isSelected =
												selected[depth] === option &&
												columnPath.every((part, level) => value[level] === part);
											const isFinal = isSelected && depth === value.length - 1;
											const path = [...columnPath, option.value];
											return (
												<div
													key={option.value}
													ref={isCursor ? cursorRef : undefined}
													role="treeitem"
													tabIndex={isCursor ? 0 : -1}
													aria-level={depth + 1}
													aria-posinset={position + 1}
													aria-setsize={column.length}
													aria-expanded={branch ? isOnPath : undefined}
													aria-selected={isFinal}
													aria-disabled={option.disabled || undefined}
													onClick={() => {
														if (option.disabled) return;
														setCursor(path);
														select(path);
													}}
													className={cn(
														"flex min-h-8 cursor-pointer select-none items-center gap-[var(--gap-sm,0.5rem)] rounded-sm px-[var(--space-2,0.5rem)] py-1.5 text-sm outline-none",
														"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
														"hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
														"forced-colors:focus-visible:[outline:2px_solid_CanvasText] forced-colors:focus-visible:-outline-offset-2",
														isOnPath && "bg-accent text-accent-foreground",
														isSelected && "font-medium",
														option.disabled &&
															"cursor-not-allowed opacity-50 hover:bg-transparent",
													)}
												>
													<span className="flex-1 truncate">{option.label}</span>
													{isFinal ? (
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
													{branch ? <Chevron className="-rotate-90 rtl:rotate-90" /> : null}
												</div>
											);
										})}
									</div>
								);
							})}
						</div>
					)}
				</PopoverContent>
			</Popover>
			{name
				? selected.map(({ value: part }, level) => (
						<input
							key={`${level}-${part}`}
							type="hidden"
							name={name}
							value={part}
							disabled={disabled}
						/>
					))
				: null}
			{required && !disabled ? (
				// Gives the browser something to validate; focus goes on to the trigger.
				<input
					required
					tabIndex={-1}
					aria-hidden="true"
					value={selectedLabel}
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
