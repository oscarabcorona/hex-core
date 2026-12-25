"use client";

import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Checkbox, type CheckboxProps } from "../checkbox/checkbox.js";

/** Props for {@link CheckboxCard}. */
export interface CheckboxCardProps
	extends Pick<
		CheckboxProps,
		| "checked"
		| "defaultChecked"
		| "onCheckedChange"
		| "name"
		| "value"
		| "disabled"
		| "required"
		| "aria-invalid"
	> {
	/** Forwarded ref onto the checkbox button inside the card. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Card heading, and the checkbox's accessible name. */
	title: React.ReactNode;
	/** Supporting text, read as the checkbox's description. */
	description?: React.ReactNode;
	/** Decorative icon shown before the text. */
	icon?: React.ReactNode;
	/** Extra content under the description, such as a price. Keep it non-interactive. */
	children?: React.ReactNode;
	/** Additional class names on the card. */
	className?: string;
}

/**
 * A checkbox drawn as a card. The whole card toggles it, which suits options
 * that need a sentence or an icon to explain themselves.
 * @example
 * ```tsx
 * <CheckboxCard
 *   name="addons"
 *   value="backups"
 *   title="Daily backups"
 *   description="Keep 30 days of history."
 * />
 * ```
 * @returns A label card containing a checkbox.
 */
export function CheckboxCard({
	ref,
	title,
	description,
	icon,
	children,
	className,
	checked: checkedProp,
	defaultChecked = false,
	onCheckedChange,
	...checkboxProps
}: CheckboxCardProps) {
	const [innerChecked, setInnerChecked] = React.useState(defaultChecked);
	const checked = checkedProp ?? innerChecked;
	const cardRef = React.useRef<HTMLLabelElement>(null);
	/** The latest form reset. Its phase is above 0 only while listeners run. */
	const resetRef = React.useRef<Event | null>(null);
	// Capture runs before the checkbox's own reset listener, which would report
	// the reset as if the user had pressed the card. It only notes the event: a
	// handler can still cancel the reset, so the state waits for useFormReset.
	React.useEffect(() => {
		const form = cardRef.current?.closest("form");
		if (!form) return;
		const noteReset = (event: Event) => {
			resetRef.current = event;
		};
		form.addEventListener("reset", noteReset, true);
		return () => form.removeEventListener("reset", noteReset, true);
	}, []);
	useFormReset(cardRef, () => setInnerChecked(defaultChecked));
	const titleId = React.useId();
	const descriptionId = React.useId();
	return (
		<label
			ref={cardRef}
			className={cn(
				"flex w-full cursor-pointer items-start gap-[var(--space-3,0.75rem)] rounded-lg border border-input bg-background p-[var(--space-4,1rem)] text-start text-foreground shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"hover:border-ring/50 hover:shadow-md active:scale-[0.98] motion-reduce:active:scale-100",
				"has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
				"has-[[data-state=checked]]:border-primary has-[[data-state=indeterminate]]:border-primary has-[[data-state=checked]]:bg-accent/50",
				"has-[[aria-invalid=true]]:border-destructive",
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
			<Checkbox
				ref={ref}
				// The card draws the focus ring.
				className="mt-0.5 focus-visible:ring-0 focus-visible:ring-offset-0"
				{...checkboxProps}
				checked={checked}
				// The browser resets the hidden input to this, so keep it on the shown state.
				defaultChecked={checked === true}
				onCheckedChange={(next) => {
					if (resetRef.current?.eventPhase) return;
					setInnerChecked(next);
					onCheckedChange?.(next);
				}}
				aria-labelledby={titleId}
				aria-describedby={description ? descriptionId : undefined}
			/>
		</label>
	);
}
