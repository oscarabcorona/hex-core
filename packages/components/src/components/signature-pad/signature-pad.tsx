"use client";

import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { useMergedRef } from "../../_shared/use-merged-ref.js";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { Input } from "../../primitives/input/input.js";
import {
	SegmentedControl,
	SegmentedControlItem,
} from "../../primitives/segmented-control/segmented-control.js";
import {
	DRAWING_WIDTH,
	LINE_WIDTH,
	type Signature,
	type SignaturePoint,
	type SignatureStroke,
	isSignatureStale,
	strokeToPath,
} from "./signature-image.js";

/** Points closer than this add nothing to the line but size. */
const MIN_STEP = 2;

/** Texts of a {@link SignaturePad}, for translation. */
export interface SignaturePadLabels {
	/** Name of the whole pad, unless `aria-label` or `aria-labelledby` gives one. */
	pad: string;
	/** Name of the choice between drawing and typing. */
	method: string;
	/** Choice: sign by hand. */
	draw: string;
	/** Choice: sign by typing. */
	type: string;
	/** Hint on the empty drawing area. */
	placeholder: string;
	/** Name of the text field for the typed name. */
	name: string;
	/** Text for the drawing area with nothing in it. */
	empty: string;
	/** Read after `empty`, for who cannot draw. */
	keyboardHint: string;
	/** Text for the drawing area with a signature in it. */
	drawn: string;
	/** Button that takes back the last line. */
	undo: string;
	/** Button that removes the signature. */
	clear: string;
	/** The same button, when what was signed has changed. */
	signAgain: string;
	/** Shown when what was signed has changed. */
	stale: string;
	/** Shown when the form is sent without a required signature. */
	required: string;
}

const DEFAULT_LABELS: SignaturePadLabels = {
	pad: "Signature",
	method: "How to sign",
	draw: "Draw",
	type: "Type",
	placeholder: "Sign here",
	name: "Full name",
	empty: "No signature yet",
	keyboardHint: "To sign with the keyboard, choose Type.",
	drawn: "Signature drawn",
	undo: "Undo line",
	clear: "Clear",
	signAgain: "Sign again",
	stale: "What you signed has changed. Please sign again.",
	required: "Please sign.",
};

/** Props for {@link SignaturePad}. */
export interface SignaturePadProps extends Omit<
	React.HTMLAttributes<HTMLDivElement>,
	"defaultValue" | "onChange" | "children"
> {
	/** Forwarded ref onto the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Controlled signature. `null` means not signed. */
	value?: Signature | null;
	/** Signature on first render when uncontrolled. */
	defaultValue?: Signature | null;
	/** Called after each line, letter, undo and clear. `null` means not signed. */
	onValueChange?: (value: Signature | null) => void;
	/**
	 * What the signature is for, such as a total or a version. It is stored with
	 * the signature. When it changes, the pad asks to sign again, and the form
	 * cannot be sent until then. When it changes back, the signature counts again.
	 */
	signedFor?: string | number;
	/** Which way to sign is shown first. Default `"draw"`. */
	defaultMethod?: "draw" | "type";
	/** Width of the drawing area divided by its height. Default `2.5`. */
	ratio?: number;
	/** Form field name. The signature is submitted under it as JSON. */
	name?: string;
	/** Require a signature before the surrounding form can be submitted. */
	required?: boolean;
	/** Message shown under the pad, which also marks it as wrong. */
	error?: React.ReactNode;
	/** Disable the pad. */
	disabled?: boolean;
	/** Show the signature without a way to change it. */
	readOnly?: boolean;
	/** Replacement texts, for translation. */
	labels?: Partial<SignaturePadLabels>;
}

/** The line being drawn. What it was started on and for is fixed at its start. */
interface ActiveLine {
	pointerId: number;
	points: SignaturePoint[];
	before: readonly SignatureStroke[];
	width: number;
	height: number;
	signedFor: string | number | undefined;
}

/**
 * A place to sign: by finger, pen or mouse, or by typing the name, which is
 * the way for a keyboard and a screen reader.
 *
 * The signature is plain data that scales with the pad. Turn it into a file
 * with `signatureToSvg` or `signatureToPng`.
 * @example
 * ```tsx
 * <SignaturePad aria-label="Signature" name="signature" required signedFor={total} />
 * ```
 * @returns A group with the pad, its buttons and its messages.
 */
export function SignaturePad({
	ref,
	value: valueProp,
	defaultValue = null,
	onValueChange,
	signedFor,
	defaultMethod = "draw",
	ratio = 2.5,
	name,
	required = false,
	error,
	disabled = false,
	readOnly = false,
	labels: labelsProp,
	className,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledBy,
	"aria-describedby": ariaDescribedBy,
	...props
}: SignaturePadProps) {
	const labels = { ...DEFAULT_LABELS, ...labelsProp };
	const id = React.useId();
	const rootRef = React.useRef<HTMLDivElement>(null);
	const setRoot = useMergedRef(rootRef, ref);
	const areaRef = React.useRef<HTMLDivElement>(null);
	const nameRef = React.useRef<HTMLInputElement>(null);
	const fieldRef = React.useRef<HTMLInputElement>(null);
	const activeRef = React.useRef<ActiveLine | null>(null);

	const [innerValue, setInnerValue] = React.useState(defaultValue);
	const [chosenMethod, setChosenMethod] = React.useState(defaultMethod);
	const [active, setActive] = React.useState<ActiveLine | null>(null);
	/** The form was sent without a signature. */
	const [asked, setAsked] = React.useState(false);
	const [resets, setResets] = React.useState(0);

	const value = valueProp === undefined ? innerValue : valueProp;
	const stale = isSignatureStale(value, signedFor);
	const locked = disabled || readOnly;
	const method = value ? (value.type === "drawn" ? "draw" : "type") : chosenMethod;
	const hasError = error !== undefined && error !== null && error !== false && error !== "";
	const missing = asked && required && !locked && !value;
	const invalid = hasError || stale || missing;
	const message = stale ? labels.stale : missing ? labels.required : null;

	const commit = (next: Signature | null) => {
		if (valueProp === undefined) setInnerValue(next);
		setAsked(false);
		onValueChange?.(next);
	};

	const dropLine = () => {
		activeRef.current = null;
		setActive(null);
	};

	useFormReset(rootRef, () => {
		dropLine();
		setInnerValue(defaultValue);
		setChosenMethod(defaultMethod);
		setAsked(false);
		setResets((count) => count + 1);
	});

	// `required` alone would let a signature for something else pass.
	const problem = locked ? "" : stale ? labels.stale : required && !value ? labels.required : "";
	React.useEffect(() => {
		fieldRef.current?.setCustomValidity(problem);
	}, [problem]);

	const drawn = value?.type === "drawn" ? value : null;
	const space = active ?? drawn ?? { width: DRAWING_WIDTH, height: DRAWING_WIDTH / ratio };
	const strokes = active ? [...active.before, active.points] : (drawn?.strokes ?? []);

	/**
	 * Where a pointer is in the drawing, which is centered in the area.
	 * @returns The point in the units of the drawing
	 */
	const locate = (event: { clientX: number; clientY: number }, width: number, height: number): SignaturePoint => {
		const box = areaRef.current?.getBoundingClientRect();
		if (!box || box.width === 0 || box.height === 0) return { x: 0, y: 0 };
		const scale = Math.min(box.width / width, box.height / height);
		const x = (event.clientX - box.left - box.width / 2) / scale + width / 2;
		const y = (event.clientY - box.top - box.height / 2) / scale + height / 2;
		const round = (coordinate: number) => Math.round(coordinate * 10) / 10;
		return { x: round(x), y: round(y) };
	};

	const startLine = (event: React.PointerEvent<HTMLDivElement>) => {
		// One finger at a time, and only the main button of a mouse.
		if (locked || activeRef.current || event.button !== 0) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		// A line on a signature for something else starts a new signature.
		const base = drawn && !stale ? drawn : null;
		const width = base?.width ?? DRAWING_WIDTH;
		const height = base?.height ?? DRAWING_WIDTH / ratio;
		const line: ActiveLine = {
			pointerId: event.pointerId,
			points: [locate(event, width, height)],
			before: base?.strokes ?? [],
			width,
			height,
			signedFor,
		};
		activeRef.current = line;
		setActive(line);
	};

	const extendLine = (event: React.PointerEvent<HTMLDivElement>) => {
		const line = activeRef.current;
		if (line?.pointerId !== event.pointerId) return;
		const points = [...line.points];
		// The browser joins fast movements into one event, and keeps the steps here.
		const steps = event.nativeEvent.getCoalescedEvents?.() ?? [];
		for (const step of steps.length > 0 ? steps : [event]) {
			const point = locate(step, line.width, line.height);
			const last = points.at(-1);
			if (!last || Math.hypot(point.x - last.x, point.y - last.y) >= MIN_STEP) points.push(point);
		}
		if (points.length === line.points.length) return;
		const next = { ...line, points };
		activeRef.current = next;
		setActive(next);
	};

	const endLine = (event: React.PointerEvent<HTMLDivElement>) => {
		const line = activeRef.current;
		if (line?.pointerId !== event.pointerId) return;
		dropLine();
		if (locked) return;
		commit({
			type: "drawn",
			strokes: [...line.before, line.points],
			width: line.width,
			height: line.height,
			...(line.signedFor === undefined ? {} : { signedFor: line.signedFor }),
		});
	};

	const undoLine = () => {
		if (!drawn) return;
		const rest = drawn.strokes.slice(0, -1);
		// Stay on the drawing area after the last line, and with it the focused button.
		setChosenMethod("draw");
		// It keeps what it was signed for: taking a line away is not signing again.
		commit(rest.length > 0 ? { ...drawn, strokes: rest } : null);
	};

	const clear = () => {
		dropLine();
		setChosenMethod(method);
		if (value) commit(null);
		if (method === "type") nameRef.current?.focus();
	};

	const chooseMethod = (next: string) => {
		dropLine();
		setChosenMethod(next === "type" ? "type" : "draw");
		if (value) commit(null);
	};

	const messageId = `${id}-message`;
	const errorId = `${id}-error`;
	const canUndo = drawn !== null;
	const canClear = value !== null;

	return (
		<div
			ref={setRoot}
			role="group"
			aria-label={ariaLabelledBy ? ariaLabel : (ariaLabel ?? labels.pad)}
			aria-labelledby={ariaLabelledBy}
			aria-disabled={disabled || undefined}
			aria-describedby={cn(ariaDescribedBy, message && messageId, hasError && errorId) || undefined}
			data-stale={stale || undefined}
			data-invalid={invalid || undefined}
			className={cn("relative grid w-full max-w-lg gap-[var(--space-2,0.5rem)]", disabled && "opacity-50", className)}
			{...props}
		>
			{locked ? null : (
				<SegmentedControl
					// A form reset puts radios back by itself, so new ones start at the right choice.
					key={resets}
					size="sm"
					aria-label={labels.method}
					value={method}
					onValueChange={chooseMethod}
				>
					<SegmentedControlItem value="draw">{labels.draw}</SegmentedControlItem>
					<SegmentedControlItem value="type">{labels.type}</SegmentedControlItem>
				</SegmentedControl>
			)}

			<div
				ref={areaRef}
				data-slot="area"
				className={cn(
					"relative w-full overflow-hidden rounded-md border border-input bg-background text-foreground shadow-xs",
					invalid && "border-destructive",
					// `touch-none` keeps the page still under the finger that signs.
					method === "draw" && !locked && "cursor-crosshair touch-none select-none",
				)}
				style={{ aspectRatio: `${space.width} / ${space.height}` }}
				{...(method === "draw" && {
					onPointerDown: startLine,
					onPointerMove: extendLine,
					onPointerUp: endLine,
					// A line that the browser cuts short is kept: it can be undone.
					onPointerCancel: endLine,
				})}
			>
				<span
					aria-hidden="true"
					className="pointer-events-none absolute inset-x-[6%] bottom-[22%] border-b border-dashed border-muted-foreground/50"
				/>
				{method === "draw" ? (
					<>
						<svg
							role="img"
							aria-label={
								strokes.length > 0
									? labels.drawn
									: locked
										? labels.empty
										: `${labels.empty}. ${labels.keyboardHint}`
							}
							viewBox={`0 0 ${space.width} ${space.height}`}
							fill="none"
							stroke="currentColor"
							strokeWidth={LINE_WIDTH}
							strokeLinecap="round"
							strokeLinejoin="round"
							className={cn("pointer-events-none absolute inset-0 size-full", stale && !active && "opacity-40")}
						>
							{strokes.map((stroke, index) => (
								<path key={index} d={strokeToPath(stroke)} />
							))}
						</svg>
						{strokes.length === 0 && !locked ? (
							<span
								aria-hidden="true"
								className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground"
							>
								{labels.placeholder}
							</span>
						) : null}
					</>
				) : (
					<Input
						ref={nameRef}
						type="text"
						autoComplete="name"
						aria-label={labels.name}
						placeholder={labels.name}
						aria-required={required || undefined}
						aria-invalid={invalid || undefined}
						aria-describedby={cn(message && messageId, hasError && errorId) || undefined}
						disabled={disabled}
						// Changing one letter of an old signature is not signing again.
						readOnly={readOnly || stale}
						value={value?.type === "typed" ? value.text : ""}
						onChange={(event) => {
							const text = event.currentTarget.value;
							setChosenMethod("type");
							commit(
								text.trim() === ""
									? null
									: { type: "typed", text, ...(signedFor === undefined ? {} : { signedFor }) },
							);
						}}
						className={cn(
							"absolute inset-0 h-full rounded-md border-0 bg-transparent px-[6%] text-center font-serif text-2xl italic shadow-none focus-visible:ring-inset focus-visible:ring-offset-0",
							stale && "text-muted-foreground",
						)}
					/>
				)}
			</div>

			{/* Always there, so that a screen reader hears the text arrive. */}
			<p id={messageId} role="status" className="text-sm text-destructive empty:absolute">
				{message}
			</p>
			{hasError ? (
				<p id={errorId} className="text-sm text-destructive">
					{error}
				</p>
			) : null}

			{locked ? null : (
				<div className="flex flex-wrap justify-end gap-[var(--space-2,0.5rem)]">
					{/* `aria-disabled` and not `disabled`, which would drop the focus after the last undo. */}
					{method === "draw" ? (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							aria-disabled={!canUndo || undefined}
							className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
							onClick={undoLine}
						>
							{labels.undo}
						</Button>
					) : null}
					<Button
						type="button"
						variant={stale ? "default" : "ghost"}
						size="sm"
						aria-disabled={!canClear || undefined}
						className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
						onClick={clear}
					>
						{stale ? labels.signAgain : labels.clear}
					</Button>
				</div>
			)}

			{name !== undefined || required || signedFor !== undefined ? (
				// Holds the value for the form, and lets the browser stop a form without a
				// signature. A field of type "hidden" is never checked.
				<input
					ref={fieldRef}
					type="text"
					name={name}
					value={value ? JSON.stringify(value) : ""}
					disabled={disabled}
					aria-hidden="true"
					tabIndex={-1}
					className="pointer-events-none absolute bottom-0 left-1/2 size-px opacity-0"
					onChange={() => {}}
					onInvalid={() => setAsked(true)}
					onFocus={() => {
						// The browser goes to the field that is wrong. Pass that on to something usable.
						const target =
							nameRef.current ?? rootRef.current?.querySelector<HTMLElement>("input:checked");
						target?.focus();
					}}
				/>
			) : null}
		</div>
	);
}

export { isSignatureStale, signatureToPng, signatureToSvg } from "./signature-image.js";
export type {
	DrawnSignature,
	Signature,
	SignaturePngOptions,
	SignaturePoint,
	SignatureStroke,
	SignatureSvgOptions,
	TypedSignature,
} from "./signature-image.js";
