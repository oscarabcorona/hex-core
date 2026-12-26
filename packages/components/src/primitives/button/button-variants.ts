import { type VariantProps, cva } from "class-variance-authority";

/**
 * CVA variants for the Button component.
 *
 * Lives in its own module so RSC-safe consumers (`Pagination`, future
 * link-styled buttons in static layouts) can import variants without
 * pulling in the full `Button` runtime — `Button` itself is client-only
 * because of `Slot` + `forwardRef` + the loading spinner. Splitting the
 * variants out keeps `dist/pagination.js` free of `@radix-ui/react-slot`.
 */
export const buttonVariants = cva(
	[
		"inline-flex items-center justify-center gap-[var(--gap-sm,0.5rem)] whitespace-nowrap rounded-md text-sm font-medium",
		"transition-all duration-[var(--duration-normal,200ms)] ease-out",
		"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
		"disabled:pointer-events-none disabled:opacity-50",
		"active:scale-[0.98]",
		"[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
	].join(" "),
	{
		variants: {
			variant: {
				default: [
					"bg-primary text-primary-foreground",
					"shadow-sm shadow-primary/20",
					"hover:bg-primary/90 hover:shadow-md hover:shadow-primary/25",
				].join(" "),
				destructive: [
					"bg-destructive text-destructive-foreground",
					"shadow-sm shadow-destructive/20",
					"hover:bg-destructive/90 hover:shadow-md hover:shadow-destructive/25",
				].join(" "),
				outline: [
					"border border-border bg-background",
					"shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
					"hover:bg-accent hover:text-accent-foreground hover:shadow-md hover:inset-ring-foreground/[0.12]",
				].join(" "),
				secondary: [
					"bg-secondary text-secondary-foreground",
					"shadow-sm inset-ring-1 inset-ring-foreground/[0.08]",
					"hover:bg-secondary/80 hover:shadow-md hover:inset-ring-foreground/15",
				].join(" "),
				ghost: "hover:bg-accent hover:text-accent-foreground",
				link: "text-primary underline-offset-4 hover:underline",
			},
			size: {
				default:
					"h-[var(--control-height-md,2.5rem)] px-[var(--space-4,1rem)] py-[var(--space-2,0.5rem)]",
				sm: "h-[var(--control-height-sm,2.25rem)] rounded-md px-[var(--space-3,0.75rem)]",
				lg: "h-[var(--control-height-lg,2.75rem)] rounded-md px-[var(--space-8,2rem)] text-base",
				icon: "h-[var(--control-height-md,2.5rem)] w-[var(--control-height-md,2.5rem)]",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

export type ButtonVariantsProps = VariantProps<typeof buttonVariants>;
