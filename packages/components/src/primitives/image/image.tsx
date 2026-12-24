"use client";

import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

const imageVariants = cva("relative block", {
	variants: {
		fit: {
			cover: "object-cover",
			contain: "object-contain",
			fill: "object-fill",
			none: "object-none",
			"scale-down": "object-scale-down",
		},
	},
	defaultVariants: { fit: "cover" },
});

type ImageStatus = "loading" | "loaded" | "error";

/** Props for {@link Image}. */
export interface ImageProps
	extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "alt" | "placeholder">,
		VariantProps<typeof imageVariants> {
	/** Forwarded ref onto the `img` element; null while the fallback shows. */
	ref?: React.Ref<HTMLImageElement>;
	/** Text alternative. Pass an empty string only for a decorative image. */
	alt: string;
	/** Width divided by height, such as `16 / 9`. Reserves the space before loading. */
	ratio?: number;
	/** Shown behind the image until it loads. Pass `null` for none. Defaults to a pulsing block. */
	placeholder?: React.ReactNode;
	/** Shown when the image is missing or fails. Defaults to a picture icon. */
	fallback?: React.ReactNode;
	/** Classes for the `img` element; `className` styles the frame around it. */
	imgClassName?: string;
}

/**
 * Picture outline shown when no custom fallback is given.
 * @returns A decorative icon
 */
function BrokenImageIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.5"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="size-8"
			aria-hidden="true"
		>
			<rect x="3" y="3" width="18" height="18" rx="2" />
			<circle cx="9" cy="9" r="2" />
			<path d="m21 15-5-5L5 21" />
		</svg>
	);
}

/**
 * Track whether the current source has loaded or failed.
 *
 * The `load` and `error` events of a server-rendered image can fire before
 * React attaches its handlers, so the element is also inspected on mount.
 * @param source - Key of the current source; empty when there is none
 * @returns The status, a setter for the event handlers, and the element ref
 */
function useImageStatus(source: string) {
	const elementRef = React.useRef<HTMLImageElement>(null);
	const [settled, setSettled] = React.useState<{ source: string; status: ImageStatus }>({
		source,
		status: "loading",
	});
	const settle = React.useCallback((status: ImageStatus) => setSettled({ source, status }), [source]);

	React.useEffect(() => {
		const element = elementRef.current;
		if (!element?.complete) return;
		if (element.naturalWidth > 0) {
			settle("loaded");
			return;
		}
		// Zero width means a failure, or an SVG with no size of its own.
		// Decoding tells them apart.
		let cancelled = false;
		element.decode().then(
			() => {
				if (!cancelled) settle("loaded");
			},
			() => {
				if (!cancelled) settle("error");
			},
		);
		return () => {
			cancelled = true;
		};
	}, [settle]);

	let status: ImageStatus = settled.source === source ? settled.status : "loading";
	if (source === "") status = "error";
	return { status, settle, elementRef };
}

/**
 * An image with reserved space, a loading placeholder and a fallback.
 *
 * The `img` is in the server HTML and is never hidden while loading, so it
 * paints without waiting for JavaScript.
 * @returns A frame holding the image, or the fallback once it fails.
 */
export function Image({
	src,
	srcSet,
	alt,
	ratio,
	fit,
	placeholder,
	fallback,
	className,
	imgClassName,
	style,
	onLoad,
	onError,
	ref,
	...props
}: ImageProps) {
	const source = [src, srcSet].filter(Boolean).join(" ");
	const { status, settle, elementRef } = useImageStatus(source);

	const setRef = React.useCallback(
		(node: HTMLImageElement | null) => {
			elementRef.current = node;
			if (typeof ref === "function") {
				const cleanup = ref(node);
				if (typeof cleanup !== "function") return undefined;
				return () => {
					elementRef.current = null;
					cleanup();
				};
			}
			if (ref) ref.current = node;
			return undefined;
		},
		[ref, elementRef],
	);

	return (
		<span
			data-status={status}
			className={cn("relative block overflow-hidden rounded-md", className)}
			style={ratio === undefined ? style : { aspectRatio: String(ratio), ...style }}
		>
			{status === "loading" && placeholder !== null ? (
				<span aria-hidden="true" className="absolute inset-0 block">
					{placeholder ?? (
						<span className="block size-full animate-pulse bg-muted motion-reduce:animate-none" />
					)}
				</span>
			) : null}
			{status === "error" ? (
				<span
					{...(alt === "" ? { "aria-hidden": true } : { role: "img", "aria-label": alt })}
					className={cn(
						"flex size-full items-center justify-center bg-muted text-sm text-muted-foreground",
						ratio === undefined && "min-h-24",
					)}
				>
					{fallback ?? <BrokenImageIcon />}
				</span>
			) : (
				<img
					{...props}
					ref={setRef}
					src={src}
					srcSet={srcSet}
					alt={alt}
					onLoad={(event) => {
						settle("loaded");
						onLoad?.(event);
					}}
					onError={(event) => {
						settle("error");
						onError?.(event);
					}}
					className={cn(
						imageVariants({ fit }),
						ratio === undefined ? "h-auto max-w-full" : "absolute inset-0 size-full",
						imgClassName,
					)}
				/>
			)}
		</span>
	);
}
