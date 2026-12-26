/** One point of a stroke, in the units of the drawing it belongs to. */
export interface SignaturePoint {
	x: number;
	y: number;
}

/** One line, from pressing down to letting go. */
export type SignatureStroke = readonly SignaturePoint[];

/** A signature made by hand. It keeps its own space, so it can be shown at any size. */
export interface DrawnSignature {
	type: "drawn";
	/** The lines, in the order they were made. */
	strokes: readonly SignatureStroke[];
	/** Width of the space the points are in. */
	width: number;
	/** Height of the space the points are in. */
	height: number;
	/** What was signed, copied from `signedFor` when the signature was made. */
	signedFor?: string | number;
}

/** A signature made by typing a name. */
export interface TypedSignature {
	type: "typed";
	/** The name as typed. */
	text: string;
	/** What was signed, copied from `signedFor` when the signature was made. */
	signedFor?: string | number;
}

/** A signature as plain data. It can be stored as JSON. */
export type Signature = DrawnSignature | TypedSignature;

/** Options for {@link signatureToSvg}. */
export interface SignatureSvgOptions {
	/** Any CSS color. Default `currentColor`, which is black in a file of its own. */
	color?: string;
}

/** Options for {@link signatureToPng}. */
export interface SignaturePngOptions {
	/** Width of the picture in pixels. The height follows. Default `1200`. */
	width?: number;
	/** Any color a canvas knows, so not a CSS variable. Default black. */
	color?: string;
	/** Color behind the signature. Default none, so the picture is see-through. */
	background?: string;
}

/** Width of the space a new signature is drawn in. */
export const DRAWING_WIDTH = 600;
/** Line width, in the same units. */
export const LINE_WIDTH = 4;
/** Height of the picture of a typed name. */
const TYPED_HEIGHT = 200;
const TYPED_FONT = "Georgia, serif";

/**
 * A number for markup, with one decimal.
 * @param value - The number
 * @returns The number as text
 */
function format(value: number): string {
	return String(Number(value.toFixed(1)));
}

/**
 * Path of a stroke: curves through the middle between points, which takes the
 * corners out of a line that was sampled in steps. A single point is a dot.
 * @param stroke - The points
 * @returns Path data for an SVG path or a `Path2D`
 */
export function strokeToPath(stroke: SignatureStroke): string {
	const [first] = stroke;
	const last = stroke.at(-1);
	if (!first || !last) return "";
	const at = (x: number, y: number) => `${format(x)} ${format(y)}`;
	let path = `M${at(first.x, first.y)}`;
	stroke.slice(1, -1).forEach((point, index) => {
		const next = stroke[index + 2] ?? last;
		path += `Q${at(point.x, point.y)} ${at((point.x + next.x) / 2, (point.y + next.y) / 2)}`;
	});
	return `${path}L${at(last.x, last.y)}`;
}

/**
 * Whether a signature was made for something else than what is there now.
 * @param signature - The signature, or `null` when there is none
 * @param signedFor - What is to be signed now
 * @returns True when it must be signed again
 * @example
 * if (isSignatureStale(signature, total)) return "Sign again";
 */
export function isSignatureStale(
	signature: Signature | null | undefined,
	signedFor: string | number | undefined,
): boolean {
	return signature != null && signedFor !== undefined && signature.signedFor !== signedFor;
}

/**
 * Space that a signature takes.
 * @param signature - The signature
 * @returns Its width and height
 */
function sizeOf(signature: Signature): { width: number; height: number } {
	return signature.type === "drawn"
		? { width: signature.width, height: signature.height }
		: { width: DRAWING_WIDTH, height: TYPED_HEIGHT };
}

/** Han, kana, Hangul, full-width forms and emoji: as wide as the letter size. */
const FULL_WIDTH =
	/[\p{Script=Han}\p{Script=Hangul}\p{Extended_Pictographic}\u3000-\u30ff\uff01-\uff60\uffe0-\uffe6]/u;

/**
 * About how wide a character is, a little more than the average of its kind.
 * @param character - One character
 * @returns Its width as a part of the letter size
 */
function widthOf(character: string): number {
	if (FULL_WIDTH.test(character)) return 1;
	return /\p{Lu}/u.test(character) ? 0.8 : 0.62;
}

/**
 * Letter size at which a name fits the picture. Estimated, since text cannot
 * be measured on a server.
 * @param text - The name
 * @returns The size, in the units of the picture
 */
function fontSizeFor(text: string): number {
	const width = [...text].reduce((sum, character) => sum + widthOf(character), 0);
	return Math.min(TYPED_HEIGHT * 0.4, (DRAWING_WIDTH * 0.9) / Math.max(1, width));
}

/**
 * Make text safe inside markup.
 * @param text - Any text
 * @returns The text with the characters of markup written out
 */
function escapeMarkup(text: string): string {
	return text
		.replace(/[\t\r\n]+/g, " ")
		.replace(/[\p{Cc}\uFFFE\uFFFF]/gu, "") // XML does not allow these.
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

/**
 * A signature as an SVG document.
 * @param signature - The signature
 * @param options - Its color
 * @param options.color - Any CSS color
 * @returns The markup, ready for a file
 * @example
 * const file = new Blob([signatureToSvg(signature)], { type: "image/svg+xml" });
 */
export function signatureToSvg(signature: Signature, { color = "currentColor" }: SignatureSvgOptions = {}): string {
	const { width, height } = sizeOf(signature);
	const paint = escapeMarkup(color);
	const body =
		signature.type === "drawn"
			? `<path d="${signature.strokes.map(strokeToPath).join("")}" fill="none" stroke="${paint}" stroke-width="${LINE_WIDTH}" stroke-linecap="round" stroke-linejoin="round"/>`
			: `<text x="${width / 2}" y="${height / 2}" fill="${paint}" font-family="${TYPED_FONT}" font-style="italic" font-size="${format(fontSizeFor(signature.text))}" text-anchor="middle" dominant-baseline="central">${escapeMarkup(signature.text)}</text>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${format(width)} ${format(height)}" width="${format(width)}" height="${format(height)}">${body}</svg>`;
}

/**
 * A signature as a PNG picture. Runs in the browser only.
 * @param signature - The signature
 * @param options - Its width and colors
 * @param options.width - Width in pixels
 * @param options.color - Color of the line
 * @param options.background - Color behind it
 * @returns The picture
 * @throws {Error} When the browser cannot make the picture
 * @example
 * const picture = await signatureToPng(signature, { width: 800 });
 */
export async function signatureToPng(
	signature: Signature,
	{ width: pixels = 1200, color, background }: SignaturePngOptions = {},
): Promise<Blob> {
	const { width, height } = sizeOf(signature);
	const scale = pixels / width;
	const canvas = document.createElement("canvas");
	canvas.width = Math.round(pixels);
	canvas.height = Math.round(height * scale);
	const context = canvas.getContext("2d");
	if (!context) throw new Error("This browser cannot draw the signature.");
	context.scale(scale, scale);
	if (background) {
		context.save();
		context.fillStyle = background;
		context.fillRect(0, 0, width, height);
		context.restore();
	}
	// A canvas starts with black.
	if (color) {
		context.fillStyle = color;
		context.strokeStyle = color;
	}
	if (signature.type === "drawn") {
		context.lineWidth = LINE_WIDTH;
		context.lineCap = "round";
		context.lineJoin = "round";
		for (const stroke of signature.strokes) context.stroke(new Path2D(strokeToPath(stroke)));
	} else {
		context.font = `italic ${fontSizeFor(signature.text)}px ${TYPED_FONT}`;
		context.textAlign = "center";
		context.textBaseline = "middle";
		context.fillText(signature.text, width / 2, height / 2, width * 0.95);
	}
	return new Promise((resolve, reject) => {
		canvas.toBlob((blob) => {
			if (blob) resolve(blob);
			else reject(new Error("The browser could not make the picture."));
		}, "image/png");
	});
}
