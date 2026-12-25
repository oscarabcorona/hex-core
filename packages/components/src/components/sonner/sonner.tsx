"use client";

import * as React from "react";
import { Toaster as SonnerToaster, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof SonnerToaster>;

/** Inline, because Sonner's own stylesheet wins over utility classes. */
const TOKEN_STYLE: React.CSSProperties & Record<`--${string}`, string> = {
	"--normal-bg": "hsl(var(--background))",
	"--normal-text": "hsl(var(--foreground))",
	"--normal-border": "hsl(var(--border))",
};

/**
 * Watch the class list of `<html>`.
 * @param onChange - Called after each change
 * @returns A function that stops watching
 */
function watchRootClass(onChange: () => void): () => void {
	const observer = new MutationObserver(onChange);
	observer.observe(document.documentElement, { attributeFilter: ["class"] });
	return () => observer.disconnect();
}

/**
 * The global toast container. Render once in your app root.
 * Sonner's Toaster in the colors of your Hex Core theme, light or dark.
 * Toasts can be used while a modal Dialog is open.
 * @param props - Sonner Toaster props (position, richColors, etc.)
 * @returns A styled container for toast notifications
 */
function Toaster({ style, ...props }: ToasterProps) {
	const dark = React.useSyncExternalStore(
		watchRootClass,
		() => document.documentElement.classList.contains("dark"),
		() => false,
	);
	return (
		// An open Radix dialog turns pointer events off for the rest of the page and
		// closes on a press outside of it. It listens on the document, which can also
		// be React's root, so stopping propagation alone would not be enough.
		<div
			className="pointer-events-auto contents"
			onPointerDown={(event) => event.nativeEvent.stopImmediatePropagation()}
		>
			<SonnerToaster
				theme={dark ? "dark" : "light"}
				className="toaster group"
				style={{ ...TOKEN_STYLE, ...style }}
				toastOptions={{
					classNames: {
						// With richColors the description takes the color of its toast.
						toast:
							"group toast [&:not([data-rich-colors=true])_[data-description]]:!text-muted-foreground",
						actionButton: "!bg-primary !text-primary-foreground",
						cancelButton: "!bg-muted !text-muted-foreground",
					},
				}}
				{...props}
			/>
		</div>
	);
}

export { Toaster, toast };
