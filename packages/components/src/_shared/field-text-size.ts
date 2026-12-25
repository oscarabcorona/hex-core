import { cn } from "../lib/utils.js";

/** A size set below the `md:` breakpoint, but not a color such as `sm:text-[#333]`. */
const SMALL_SCREEN_SIZE = /^(?:sm|min-\[[^\]]+\]):text-(?:xs|sm|base|lg|\d?xl|\[(?:length:|[\d.]|calc|clamp|min|max))/;

/**
 * Text size of a text field. iOS zooms the page in on text under 16px, so
 * phones get 16px and wider windows 14px. A size in the caller's own classes
 * wins, which a plain merge would not do for the `md:` one. So does a line
 * height, which `md:text-sm` would reset in Tailwind 3.
 * @param className - The caller's classes
 * @returns The classes to put before the caller's
 */
export function fieldTextSize(className: string | undefined): string {
	const classes = className ?? "";
	if (!cn("text-[0px]", classes).startsWith("text-[0px]")) return "";
	if (classes.split(/\s+/).some((name) => SMALL_SCREEN_SIZE.test(name))) return "text-base";
	return /(?:^|\s)leading-/.test(classes) ? "text-base md:text-[0.875rem]" : "text-base md:text-sm";
}
