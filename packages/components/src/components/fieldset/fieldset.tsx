"use client";

import { Fieldset as FieldsetPrimitive } from "@base-ui/react/fieldset";
import * as React from "react";
import { cn } from "../../lib/utils.js";

interface FieldsetContextValue {
	descriptionId: string;
	setHasDescription: (present: boolean) => void;
}

const FieldsetContext = React.createContext<FieldsetContextValue | null>(null);

/** Props for {@link Fieldset}. */
export interface FieldsetProps extends React.ComponentProps<"fieldset"> {
	/** Disable every control inside, including nested fieldsets. */
	disabled?: boolean;
}

/**
 * Groups related fields under one shared name, such as the parts of an address.
 * @example
 * ```tsx
 * <Fieldset>
 *   <FieldsetLegend>Billing address</FieldsetLegend>
 *   <Field name="street">...</Field>
 * </Fieldset>
 * ```
 * @returns A fieldset named by its legend and described by its description.
 */
export function Fieldset({ className, "aria-describedby": describedBy, ...props }: FieldsetProps) {
	const descriptionId = React.useId();
	const [hasDescription, setHasDescription] = React.useState(false);
	const context = React.useMemo(() => ({ descriptionId, setHasDescription }), [descriptionId]);
	const description = [describedBy, hasDescription ? descriptionId : undefined]
		.filter(Boolean)
		.join(" ");

	return (
		<FieldsetContext.Provider value={context}>
			<FieldsetPrimitive.Root
				{...props}
				aria-describedby={description || undefined}
				className={cn("m-0 grid w-full min-w-0 gap-[var(--space-4,1rem)] border-0 p-0", className)}
			/>
		</FieldsetContext.Provider>
	);
}

/** Props for {@link FieldsetLegend}. */
export type FieldsetLegendProps = React.ComponentProps<"div">;

/**
 * The name of the group. It is a `div` linked by id, so unlike a native
 * legend it follows the layout of the fieldset.
 * @returns The group's visible name.
 */
export function FieldsetLegend({ className, ...props }: FieldsetLegendProps) {
	return (
		<FieldsetPrimitive.Legend
			{...props}
			className={cn("text-base font-semibold leading-none data-[disabled]:opacity-70", className)}
		/>
	);
}

/** Props for {@link FieldsetDescription}. */
export type FieldsetDescriptionProps = Omit<React.ComponentProps<"p">, "id">;

/**
 * Help text for the whole group, read when focus enters it.
 * @returns A paragraph referenced by the fieldset's `aria-describedby`.
 */
export function FieldsetDescription({ className, ...props }: FieldsetDescriptionProps) {
	const context = React.useContext(FieldsetContext);
	const setHasDescription = context?.setHasDescription;
	React.useEffect(() => {
		setHasDescription?.(true);
		return () => setHasDescription?.(false);
	}, [setHasDescription]);

	return (
		<p
			{...props}
			id={context?.descriptionId}
			className={cn("-mt-[var(--space-2,0.5rem)] text-sm text-muted-foreground", className)}
		/>
	);
}
