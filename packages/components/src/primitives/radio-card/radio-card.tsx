"use client";

import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { RadioGroup, RadioGroupItem } from "../radio-group/radio-group.js";

/** Props for {@link RadioCardGroup}. */
export interface RadioCardGroupProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "dir"> {
	/** Forwarded ref onto the root `role="radiogroup"` element. */
	ref?: React.Ref<HTMLDivElement>;
	/** Controlled selected value. */
	value?: string;
	/** Selected value on first render when uncontrolled. */
	defaultValue?: string;
	/** Called with the value of the card the user picks. */
	onValueChange?: (value: string) => void;
	/** Form field name. The selected value is submitted under it. */
	name?: string;
	/** Disable every card. */
	disabled?: boolean;
	/** Require a choice before the surrounding form can be submitted. */
	required?: boolean;
	/** Reading direction, which decides what the left and right arrow keys do. */
	dir?: "ltr" | "rtl";
}

/**
 * Lays out {@link RadioCard} options and holds the single selected value.
 * @example
 * ```tsx
 * <RadioCardGroup defaultValue="pro" aria-label="Plan" className="sm:grid-cols-2">
 *   <RadioCard value="free" title="Free" description="For side projects." />
 *   <RadioCard value="pro" title="Pro" description="For small teams." />
 * </RadioCardGroup>
 * ```
 * @returns A radio group laid out as a grid of cards.
 */
export function RadioCardGroup({
	ref,
	value: valueProp,
	defaultValue,
	onValueChange,
	className,
	...props
}: RadioCardGroupProps) {
	const [innerValue, setInnerValue] = React.useState(defaultValue);
	/** The latest form reset. Its phase is above 0 only while listeners run. */
	const resetRef = React.useRef<Event | null>(null);
	const rootRef = React.useRef<HTMLDivElement | null>(null);
	const setRoot = React.useCallback(
		(node: HTMLDivElement | null) => {
			rootRef.current = node;
			const cleanup = typeof ref === "function" ? ref(node) : undefined;
			if (ref && typeof ref !== "function") ref.current = node;
			return () => {
				rootRef.current = null;
				if (typeof cleanup === "function") cleanup();
				else if (typeof ref === "function") ref(null);
				else if (ref) ref.current = null;
			};
		},
		[ref],
	);

	// Capture runs before the radio group's own reset listener, which would report
	// the reset as if the user had picked a card. It only notes the event: a
	// handler can still cancel the reset, so the state waits for useFormReset.
	React.useEffect(() => {
		const form = rootRef.current?.closest("form");
		if (!form) return;
		const noteReset = (event: Event) => {
			resetRef.current = event;
		};
		form.addEventListener("reset", noteReset, true);
		return () => form.removeEventListener("reset", noteReset, true);
	}, []);
	// The browser checks whichever hidden radio it holds as the default, so point
	// that at the value to show.
	useFormReset(rootRef, () => {
		const target = valueProp ?? defaultValue;
		for (const radio of rootRef.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? []) {
			radio.defaultChecked = radio.value === target;
		}
		setInnerValue(defaultValue);
	});

	return (
		<RadioGroup
			ref={setRoot}
			// An empty string, not undefined, so the group stays controlled from the start.
			value={valueProp ?? innerValue ?? ""}
			onValueChange={(next) => {
				if (resetRef.current?.eventPhase) return;
				setInnerValue(next);
				onValueChange?.(next);
			}}
			className={cn("gap-[var(--space-3,0.75rem)]", className)}
			{...props}
		/>
	);
}

/** Props for {@link RadioCard}. */
export interface RadioCardProps {
	/** Forwarded ref onto the radio button inside the card. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Value reported when this card is selected. */
	value: string;
	/** Card heading, and the radio's accessible name. */
	title: React.ReactNode;
	/** Supporting text, read as the radio's description. */
	description?: React.ReactNode;
	/** Decorative icon shown before the text. */
	icon?: React.ReactNode;
	/** Extra content under the description, such as a price. Keep it non-interactive. */
	children?: React.ReactNode;
	/** Disable this card only. */
	disabled?: boolean;
	/** Additional class names on the card. */
	className?: string;
}

/**
 * One option of a {@link RadioCardGroup}. The whole card selects it.
 * @returns A label card containing a radio button.
 */
export function RadioCard({
	ref,
	value,
	title,
	description,
	icon,
	children,
	disabled,
	className,
}: RadioCardProps) {
	const titleId = React.useId();
	const descriptionId = React.useId();
	return (
		<label
			className={cn(
				"flex w-full cursor-pointer items-start gap-[var(--space-3,0.75rem)] rounded-lg border border-input bg-background p-[var(--space-4,1rem)] text-start text-foreground shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"hover:border-ring/50 hover:shadow-md active:scale-[0.98] motion-reduce:active:scale-100",
				"has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
				"has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent/50",
				"has-[:disabled]:cursor-not-allowed has-[:disabled]:bg-muted/40 has-[:disabled]:text-muted-foreground has-[:disabled]:shadow-none has-[:disabled]:hover:border-input has-[:disabled]:active:scale-100",
				className,
			)}
		>
			{icon ? (
				<span aria-hidden="true" className="mt-0.5 shrink-0 text-muted-foreground [&_svg]:size-5">
					{icon}
				</span>
			) : null}
			<span className="grid min-w-0 flex-1 gap-[var(--space-1,0.25rem)]">
				<span id={titleId} className="text-sm font-medium leading-5">
					{title}
				</span>
				{description ? (
					<span id={descriptionId} className="text-sm text-muted-foreground">
						{description}
					</span>
				) : null}
				{children}
			</span>
			<RadioGroupItem
				ref={ref}
				value={value}
				disabled={disabled}
				// The card draws the focus ring.
				className="mt-0.5 shrink-0 focus-visible:ring-0 focus-visible:ring-offset-0"
				aria-labelledby={titleId}
				aria-describedby={description ? descriptionId : undefined}
			/>
		</label>
	);
}
