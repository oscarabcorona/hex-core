import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

const headingVariants = cva("text-balance font-semibold text-foreground", {
	variants: {
		size: {
			xs: "text-base leading-6",
			sm: "text-lg leading-7",
			md: "text-xl leading-7 tracking-tight",
			lg: "text-2xl leading-8 tracking-tight",
			xl: "text-3xl leading-9 tracking-tight",
			"2xl": "text-4xl leading-tight tracking-tight",
		},
	},
});

const textVariants = cva("", {
	variants: {
		size: {
			xs: "text-xs leading-5",
			sm: "text-sm leading-6",
			md: "text-base leading-7",
			lg: "text-lg leading-8",
			xl: "text-xl leading-8",
		},
		tone: {
			default: "text-foreground",
			muted: "text-muted-foreground",
			destructive: "text-destructive",
		},
		weight: {
			normal: "font-normal",
			medium: "font-medium",
			semibold: "font-semibold",
		},
	},
	defaultVariants: { size: "md", tone: "default", weight: "normal" },
});

/** Document outline level of a {@link Heading}. */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/** Visual size of a {@link Heading}, independent of its level. */
export type HeadingSize = NonNullable<VariantProps<typeof headingVariants>["size"]>;

const HEADING_TAG = { 1: "h1", 2: "h2", 3: "h3", 4: "h4", 5: "h5", 6: "h6" } as const;

const HEADING_SIZE: Readonly<Record<HeadingLevel, HeadingSize>> = {
	1: "2xl",
	2: "xl",
	3: "lg",
	4: "md",
	5: "sm",
	6: "xs",
};

/** Props for {@link Heading}. */
export interface HeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
	/** Forwarded ref onto the heading element. Needs React 19. */
	ref?: React.Ref<HTMLHeadingElement>;
	/** Outline level: picks the `h1` to `h6` element. Defaults to 2. */
	level?: HeadingLevel;
	/** Visual size. Defaults to the usual size for the level. */
	size?: HeadingSize;
}

/**
 * A heading whose outline level and visual size are chosen separately, so a
 * small card title can still be the `h2` the page outline needs.
 * @returns An `h1` to `h6` element.
 * @example
 * ```tsx
 * <Heading level={2} size="sm">Billing</Heading>
 * ```
 */
export function Heading({ level = 2, size, className, ref, ...props }: HeadingProps) {
	const Tag = HEADING_TAG[level];
	return (
		<Tag
			ref={ref}
			className={cn(headingVariants({ size: size ?? HEADING_SIZE[level] }), className)}
			{...props}
		/>
	);
}

/** Props for {@link Text}. */
export interface TextProps
	extends React.HTMLAttributes<HTMLElement>,
		VariantProps<typeof textVariants> {
	/** Forwarded ref onto the rendered element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
	/** Element to render. Use `span` inside other text. Defaults to `p`. */
	as?: "p" | "span" | "div" | "strong" | "em" | "small";
}

// Typed as ElementType so one ref type covers every tag.
const TEXT_TAG: Readonly<Record<NonNullable<TextProps["as"]>, React.ElementType>> = {
	p: "p",
	span: "span",
	div: "div",
	strong: "strong",
	em: "em",
	small: "small",
};

/**
 * Body copy with size, tone and weight from the type scale.
 * @returns A paragraph, or the element named by `as`.
 */
export function Text({ as = "p", size, tone, weight, className, ref, ...props }: TextProps) {
	const Tag = TEXT_TAG[as];
	return <Tag ref={ref} className={cn(textVariants({ size, tone, weight }), className)} {...props} />;
}

/** Props for {@link Lead}. */
export type LeadProps = Omit<TextProps, "size" | "tone">;

/**
 * The introductory paragraph under a page title: larger and quieter than body copy.
 * @returns A {@link Text} preset.
 */
export function Lead({ className, ...props }: LeadProps) {
	return <Text size="xl" tone="muted" className={cn("text-pretty", className)} {...props} />;
}

/** Props for {@link Muted}. */
export type MutedProps = Omit<TextProps, "size" | "tone">;

/**
 * Small secondary copy: captions, hints, timestamps.
 * @returns A {@link Text} preset.
 */
export function Muted(props: MutedProps) {
	return <Text size="sm" tone="muted" {...props} />;
}

/*
 * Prose reaches only elements that carry no class of their own. Rich content
 * from a CMS or a Markdown renderer is bare, while every Hex component sets
 * classes, so a Button or Card placed in the flow keeps its own look.
 */
const proseVariants = cva(
	[
		"max-w-[65ch] break-words text-foreground *:first:mt-0 *:last:mb-0",
		"[&_:where(p:not([class]))]:my-[1.25em]",
		"[&_:where(h1:not([class]))]:mb-[0.8em] [&_:where(h1:not([class]))]:text-[2.25em] [&_:where(h1:not([class]))]:font-semibold [&_:where(h1:not([class]))]:leading-tight [&_:where(h1:not([class]))]:tracking-tight",
		"[&_:where(h2:not([class]))]:mt-[2em] [&_:where(h2:not([class]))]:mb-[0.8em] [&_:where(h2:not([class]))]:text-[1.5em] [&_:where(h2:not([class]))]:font-semibold [&_:where(h2:not([class]))]:leading-snug [&_:where(h2:not([class]))]:tracking-tight",
		"[&_:where(h3:not([class]))]:mt-[1.6em] [&_:where(h3:not([class]))]:mb-[0.6em] [&_:where(h3:not([class]))]:text-[1.25em] [&_:where(h3:not([class]))]:font-semibold [&_:where(h3:not([class]))]:leading-snug",
		"[&_:where(h4:not([class]),h5:not([class]),h6:not([class]))]:mt-[1.5em] [&_:where(h4:not([class]),h5:not([class]),h6:not([class]))]:mb-[0.5em] [&_:where(h4:not([class]),h5:not([class]),h6:not([class]))]:font-semibold",
		"[&_:where(a:not([class]))]:font-medium [&_:where(a:not([class]))]:text-primary [&_:where(a:not([class]))]:underline [&_:where(a:not([class]))]:underline-offset-4",
		"[&_:where(ul:not([class]))]:my-[1.25em] [&_:where(ul:not([class]))]:list-disc [&_:where(ul:not([class]))]:ps-[1.6em]",
		"[&_:where(ol:not([class]))]:my-[1.25em] [&_:where(ol:not([class]))]:list-decimal [&_:where(ol:not([class]))]:ps-[1.6em]",
		"[&_:where(li:not([class]))]:my-[0.5em] [&_:where(li:not([class]))]:ps-[0.4em]",
		"[&_:where(blockquote:not([class]))]:my-[1.6em] [&_:where(blockquote:not([class]))]:border-s-4 [&_:where(blockquote:not([class]))]:border-border [&_:where(blockquote:not([class]))]:ps-[1em] [&_:where(blockquote:not([class]))]:text-muted-foreground",
		"[&_:where(code:not([class],pre_*))]:rounded [&_:where(code:not([class],pre_*))]:bg-muted [&_:where(code:not([class],pre_*))]:px-[0.35em] [&_:where(code:not([class],pre_*))]:py-[0.15em] [&_:where(code:not([class],pre_*))]:font-mono [&_:where(code:not([class],pre_*))]:text-[0.875em]",
		"[&_:where(pre:not([class]))]:my-[1.6em] [&_:where(pre:not([class]))]:overflow-x-auto [&_:where(pre:not([class]))]:rounded-md [&_:where(pre:not([class]))]:bg-muted [&_:where(pre:not([class]))]:p-[1em] [&_:where(pre:not([class]))]:font-mono [&_:where(pre:not([class]))]:text-[0.875em]",
		"[&_:where(img:not([class]))]:my-[1.6em] [&_:where(img:not([class]))]:h-auto [&_:where(img:not([class]))]:max-w-full [&_:where(img:not([class]))]:rounded-md",
		"[&_:where(hr:not([class]))]:my-[2.5em] [&_:where(hr:not([class]))]:border-border",
		"[&_:where(table:not([class]))]:my-[1.6em] [&_:where(table:not([class]))]:w-full [&_:where(table:not([class]))]:text-[0.875em]",
		"[&_:where(th:not([class]))]:border-b [&_:where(th:not([class]))]:border-border [&_:where(th:not([class]))]:p-[0.6em] [&_:where(th:not([class]))]:text-start [&_:where(th:not([class]))]:font-semibold",
		"[&_:where(td:not([class]))]:border-b [&_:where(td:not([class]))]:border-border [&_:where(td:not([class]))]:p-[0.6em]",
	].join(" "),
	{
		variants: {
			size: {
				sm: "text-sm leading-6",
				md: "text-base leading-7",
				lg: "text-lg leading-8",
			},
		},
		defaultVariants: { size: "md" },
	},
);

/** Props for {@link Prose}. */
export interface ProseProps
	extends React.HTMLAttributes<HTMLDivElement>,
		VariantProps<typeof proseVariants> {
	/** Forwarded ref onto the wrapper. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * Styles long rich content (CMS output, rendered Markdown) from one wrapper.
 *
 * Only elements without a `class` are styled, so Hex components placed inside
 * keep their own look. It does not sanitize: clean untrusted HTML first.
 * @returns A div with a readable line length and vertical rhythm.
 */
export function Prose({ size, className, ref, ...props }: ProseProps) {
	return <div ref={ref} className={cn(proseVariants({ size }), className)} {...props} />;
}
