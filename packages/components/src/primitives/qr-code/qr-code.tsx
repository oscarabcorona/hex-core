import * as React from "react";
import { type QrCodeGenerateResult, encode } from "uqr";
import { cn } from "../../lib/utils.js";

/** Share of the code that can be damaged and still scan: L 7%, M 15%, Q 25%, H 30%. */
export type QrCodeLevel = "L" | "M" | "Q" | "H";

/** Props for {@link QrCode}. */
export interface QrCodeProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "role"> {
	/** Forwarded ref onto the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Text or URL to encode. Shorter values make larger, easier to scan modules. */
	value: string;
	/** Accessible name. Say what scanning does, such as "QR code to join the workspace". */
	label?: string;
	/** Width and height in pixels. Shrinks to fit a narrower parent. */
	size?: number;
	/** Error-correction level. A logo always raises it to H. */
	level?: QrCodeLevel;
	/** Empty border in modules. The QR standard asks for at least 4. */
	quietZone?: number;
	/** Decorative logo shown in the center, over a cleared square. */
	logo?: React.ReactNode;
	/** Text shown in place of the code when the value is empty or too long to encode. */
	errorText?: string;
}

/** Share of the symbol's width the logo covers. Its area stays far below what level H restores. */
const LOGO_RATIO = 0.22;

/**
 * Encode a value without throwing.
 * @param value - Text to encode
 * @param level - Error-correction level
 * @returns The code without a border, or null when the value cannot be encoded
 */
function tryEncode(value: string, level: QrCodeLevel): QrCodeGenerateResult | null {
	if (value === "") return null;
	try {
		return encode(value, { ecc: level, border: 0, boostEcc: true });
	} catch {
		// uqr throws when the text exceeds the capacity of the largest version.
		return null;
	}
}

/**
 * Turn the module grid into one SVG path, merging runs of dark modules so
 * that no hairline gaps show between neighbors.
 * @param rows - The grid, true for dark
 * @param offset - Quiet zone width in modules
 * @param clear - Side of the centered square to leave empty, 0 for none
 * @returns The path data
 */
function modulesToPath(rows: readonly (readonly boolean[])[], offset: number, clear: number): string {
	const from = (rows.length - clear) / 2;
	const to = from + clear;
	let path = "";
	rows.forEach((row, y) => {
		let start = -1;
		for (let x = 0; x <= row.length; x++) {
			const cleared = x >= from && x < to && y >= from && y < to;
			// One step past the end closes a run that reaches the edge.
			const dark = x < row.length && row[x] === true && !cleared;
			if (dark && start === -1) start = x;
			if (!dark && start !== -1) {
				path += `M${start + offset} ${y + offset}h${x - start}v1h${start - x}z`;
				start = -1;
			}
		}
	});
	return path;
}

/**
 * QR code drawn as SVG on the server, with no client JavaScript.
 *
 * Colors: many scanners reject light modules on a dark ground, so this is the
 * one surface that must not follow the theme. Theme tokens such as foreground
 * and background swap in dark mode and would invert the code. The Tailwind
 * `black` and `white` palette tokens do not depend on mode, so the code keeps
 * dark modules on a light ground everywhere, including the quiet zone. Forced
 * colors and ink-saving print modes are opted out for the same reason.
 * @example
 * ```tsx
 * <QrCode value="https://example.com/join" label="QR code to join the workspace" />
 * ```
 * @returns An image element holding the code, or the error text.
 */
function QrCode({
	value,
	label = "QR code",
	size = 160,
	level = "M",
	quietZone = 4,
	logo,
	errorText = "This QR code could not be created.",
	className,
	style,
	ref,
	...props
}: QrCodeProps) {
	const hasLogo = logo !== undefined && logo !== null && logo !== false;
	const effectiveLevel = hasLogo ? "H" : level;
	const code = tryEncode(value, effectiveLevel);
	const box = { width: size, ...style };

	if (code === null) {
		return (
			<div
				ref={ref}
				className={cn(
					"flex aspect-square max-w-full items-center justify-center rounded-md border border-border p-[var(--space-3,0.75rem)] text-center text-sm text-muted-foreground",
					className,
				)}
				style={box}
				{...props}
			>
				{errorText}
			</div>
		);
	}

	const border = Math.max(0, Math.floor(quietZone));
	const side = code.size + border * 2;
	// QR sizes are always odd, so an odd clearing centers on whole modules.
	const target = Math.ceil(code.size * LOGO_RATIO);
	const clear = hasLogo ? (target % 2 === 1 ? target : target + 1) : 0;

	return (
		<div
			ref={ref}
			role="img"
			aria-label={label}
			data-level={effectiveLevel}
			className={cn(
				"relative aspect-square max-w-full overflow-hidden rounded-md bg-white [forced-color-adjust:none] [print-color-adjust:exact]",
				className,
			)}
			style={box}
			{...props}
		>
			<svg
				viewBox={`0 0 ${side} ${side}`}
				shapeRendering="crispEdges"
				aria-hidden="true"
				className="size-full fill-black"
			>
				<path d={modulesToPath(code.data, border, clear)} />
			</svg>
			{hasLogo ? (
				<span
					className="absolute inset-0 m-auto flex items-center justify-center overflow-hidden text-black [&>*]:max-h-full [&>*]:max-w-full"
					style={{ width: `${((clear - 1) / side) * 100}%`, height: `${((clear - 1) / side) * 100}%` }}
				>
					{logo}
				</span>
			) : null}
		</div>
	);
}

export { QrCode };
