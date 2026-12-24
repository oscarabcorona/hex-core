"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { Checkbox } from "../../primitives/checkbox/checkbox.js";
import { Label } from "../../primitives/label/label.js";
import { Textarea } from "../../primitives/textarea/textarea.js";

/** Where the request stands. */
export type ConfirmationState = "pending" | "approved" | "rejected";

/** How much harm the action can do. Drives the notice and the approve button. */
export type ConfirmationRisk = "low" | "medium" | "high";

/** What the user decided. */
export interface ConfirmationDecision {
	/** `true` to run the tool, `false` to refuse. */
	approved: boolean;
	/** Why it was refused, when the user wrote a reason. Send it to the model. */
	reason?: string;
	/** Whether the user ticked the `rememberLabel` checkbox. Only set on approval. */
	remember?: boolean;
}

/** Texts that the component writes on its own. Replace them to translate it. */
export interface ConfirmationLabels {
	/** Result after an approval. */
	approved: string;
	/** Result after a refusal. */
	rejected: string;
	/** Button that leaves the reason field. */
	back: string;
	/** Text of the pressed button while the decision is sent. */
	sending: string;
	/** Name of the reason field. */
	reason: string;
	/** Hint inside the reason field. */
	reasonPlaceholder: string;
	/** Notice on a high-risk request. Pass an empty string for no notice. */
	highRisk: string;
	/** Name of the arguments box. Receives `toolName`. */
	arguments: (toolName: string | undefined) => string;
	/** Shown in place of arguments that can't be printed. */
	unreadableArguments: string;
}

/** Props of {@link Confirmation}. */
export interface ConfirmationProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "title" | "defaultValue"> {
	/** Ref to the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/**
	 * Id of the tool call. Pass it when one card shows one request after another:
	 * a new id starts over, and an answer still on its way for the old id is ignored.
	 */
	requestId?: string;
	/** The question, in the user's words: "Send this email to Ana?". */
	title: React.ReactNode;
	/** What happens if the user approves. */
	description?: React.ReactNode;
	/** Name of the tool that waits for approval. */
	toolName?: string;
	/** Arguments of the call, printed as JSON. For a friendlier preview use `children`. */
	args?: unknown;
	/** How much harm the action can do. Defaults to `"medium"`. */
	risk?: ConfirmationRisk;
	/** Where the request stands. Pass it to control the card, or to show an old decision. */
	state?: ConfirmationState;
	/** First state when uncontrolled. Defaults to `"pending"`. */
	defaultState?: ConfirmationState;
	/**
	 * Called once with the decision. Return a promise to keep the buttons busy
	 * until it settles. If it throws or rejects, the card stays open, shows
	 * `errorMessage` and can be answered again. After a success the buttons stay
	 * locked, also when a controlled `state` is still `"pending"`.
	 */
	onDecision?: (decision: ConfirmationDecision) => void | PromiseLike<void>;
	/** Ask for an optional reason after Reject. */
	askReason?: boolean;
	/** Text of a checkbox that lets the user approve later calls too. No checkbox without it. */
	rememberLabel?: string;
	/** Text of the approve button. Defaults to "Approve". */
	approveLabel?: string;
	/** Text of the reject button. Defaults to "Reject". */
	rejectLabel?: string;
	/** Shown when `onDecision` rejects. */
	errorMessage?: string;
	/** Replacement texts for translation. */
	labels?: Partial<ConfirmationLabels>;
	/** Preview of the action, such as the email to be sent. */
	children?: React.ReactNode;
}

const RISK_BORDER: Record<ConfirmationRisk, string> = {
	low: "border-border",
	medium: "border-foreground/20",
	high: "border-destructive/50",
};

const DEFAULT_LABELS: ConfirmationLabels = {
	approved: "Approved",
	rejected: "Rejected",
	back: "Back",
	sending: "Sending…",
	reason: "Reason (optional)",
	reasonPlaceholder: "What should the assistant do instead?",
	highRisk: "This can't be undone",
	arguments: (toolName) => (toolName === undefined ? "Arguments" : `Arguments of ${toolName}`),
	unreadableArguments: "These arguments can't be shown. Check them before you approve.",
};

/**
 * Asks the user to approve or reject one tool call, inside the conversation.
 * After the decision the card stays as a record of it.
 *
 * `Plan` approves a list of steps before a run, `ToolCall` shows a call that
 * already runs, and `AlertDialog` interrupts the page to confirm something the
 * user started. `Confirmation` waits in the chat for something the agent wants.
 * @example
 * <Confirmation
 *   requestId={callId}
 *   title="Refund $40 to Ana?"
 *   toolName="createRefund"
 *   args={{ order: "A-1042", amount: 40 }}
 *   risk="high"
 *   onDecision={({ approved, reason }) => respond(callId, approved, reason)}
 * />
 * @returns A card with the request, and its buttons while it is pending.
 */
function Confirmation({ requestId, ...props }: ConfirmationProps) {
	// A new request is a new card, so nothing typed, ticked or still being sent can reach it.
	return <ConfirmationCard key={requestId} {...props} />;
}

/**
 * The card for one request.
 * @returns The card.
 */
function ConfirmationCard({
	title,
	description,
	toolName,
	args,
	risk = "medium",
	state: controlledState,
	defaultState = "pending",
	onDecision,
	askReason = false,
	rememberLabel,
	approveLabel = "Approve",
	rejectLabel = "Reject",
	errorMessage = "Your answer could not be sent. Try again.",
	labels: labelsProp,
	children,
	className,
	ref,
	...props
}: Omit<ConfirmationProps, "requestId">) {
	const labels = { ...DEFAULT_LABELS, ...labelsProp };
	const id = React.useId();
	const [internalState, setInternalState] = React.useState(defaultState);
	const state = controlledState ?? internalState;
	// "sent" is a decision that went through while the parent still says "pending".
	const [lock, setLock] = React.useState<"approve" | "reject" | "sent" | null>(null);
	const [failed, setFailed] = React.useState(false);
	const [writing, setWriting] = React.useState(false);
	const [reason, setReason] = React.useState("");
	const [remember, setRemember] = React.useState(false);

	// A ref as well as state: two fast clicks land before the next render.
	const lockedRef = React.useRef(false);
	const attemptRef = React.useRef(0);
	const focusRef = React.useRef<"result" | "reason" | "reject" | null>(null);
	const contentRef = React.useRef<HTMLDivElement>(null);
	const resultRef = React.useRef<HTMLParagraphElement>(null);
	const reasonRef = React.useRef<HTMLTextAreaElement>(null);
	const rejectRef = React.useRef<HTMLButtonElement>(null);

	// Once answered, a parent that asks again gets working buttons.
	React.useEffect(() => {
		if (state === "pending") return;
		attemptRef.current += 1;
		lockedRef.current = false;
		setLock(null);
	}, [state]);

	// The control that had focus is replaced, so focus moves to what took its place.
	React.useEffect(() => {
		const target = { result: resultRef, reason: reasonRef, reject: rejectRef };
		if (focusRef.current === null) return;
		if (focusRef.current === "result" && state === "pending") return;
		if (isFocusFree(contentRef.current)) target[focusRef.current].current?.focus();
		focusRef.current = null;
	}, [state, writing]);

	const canGoBack = writing && lock === null && state === "pending";
	// In the capture phase on the window, so a dialog around the card does not close first.
	React.useEffect(() => {
		if (!canGoBack) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || event.target !== reasonRef.current) return;
			event.preventDefault();
			event.stopPropagation();
			focusRef.current = "reject";
			setWriting(false);
		};
		window.addEventListener("keydown", onKeyDown, true);
		return () => window.removeEventListener("keydown", onKeyDown, true);
	}, [canGoBack]);

	const decide = async (decision: ConfirmationDecision) => {
		if (lockedRef.current) return;
		lockedRef.current = true;
		attemptRef.current += 1;
		const attempt = attemptRef.current;
		setFailed(false);
		focusRef.current = "result";
		try {
			const result = onDecision?.(decision);
			if (isThenable(result)) {
				setLock(decision.approved ? "approve" : "reject");
				await result;
			}
			setInternalState(decision.approved ? "approved" : "rejected");
			// The lock stays: a parent that is slow to change `state` must not get a second answer.
			if (attemptRef.current === attempt) setLock("sent");
		} catch {
			setFailed(true);
			if (attemptRef.current !== attempt) return;
			focusRef.current = null;
			lockedRef.current = false;
			setLock(null);
		}
	};

	const approve = () =>
		decide(rememberLabel === undefined ? { approved: true } : { approved: true, remember });
	const reject = () => {
		const text = reason.trim();
		return decide(text === "" ? { approved: false } : { approved: false, reason: text });
	};
	const showReason = (show: boolean) => {
		focusRef.current = show ? "reason" : "reject";
		setWriting(show);
	};

	const pending = state === "pending";
	const locked = lock !== null;
	const busy = lock === "approve" || lock === "reject";
	const lockProps = { "aria-disabled": locked || undefined, className: "aria-disabled:opacity-50" };

	return (
		<div
			ref={ref}
			role="group"
			aria-labelledby={`${id}-title`}
			aria-describedby={description ? `${id}-description` : undefined}
			aria-busy={busy || undefined}
			data-state={state}
			className={cn(
				"flex w-full flex-col gap-[var(--space-3,0.75rem)] rounded-md border bg-card p-[var(--space-4,1rem)] text-sm text-card-foreground",
				pending ? cn("shadow-sm", RISK_BORDER[risk]) : "border-border",
				className,
			)}
			{...props}
		>
			<div ref={contentRef} className="flex flex-col gap-1">
				<p id={`${id}-title`} className="m-0 font-medium leading-snug">
					{title}
				</p>
				{description ? (
					<p id={`${id}-description`} className="m-0 text-muted-foreground">
						{description}
					</p>
				) : null}
				{pending && risk === "high" && labels.highRisk !== "" ? (
					<p className="m-0 flex items-center gap-1.5 text-xs font-medium text-destructive">
						<WarningIcon />
						{labels.highRisk}
					</p>
				) : null}
			</div>

			{children}

			{toolName !== undefined || args !== undefined ? (
				<div className="overflow-hidden rounded-sm border border-foreground/[0.08] bg-muted/40 text-xs">
					{toolName !== undefined ? <code className="block break-all px-3 py-1.5 font-mono">{toolName}</code> : null}
					{args !== undefined ? (
						<pre
							// Focusable so a long call can be scrolled with the keyboard.
							tabIndex={0}
							role="region"
							aria-label={labels.arguments(toolName)}
							className={cn(
								"m-0 max-h-48 overflow-auto px-3 py-2 font-mono leading-relaxed",
								"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
								toolName !== undefined && "border-t border-foreground/[0.08]",
							)}
						>
							{printArgs(args) ?? labels.unreadableArguments}
						</pre>
					) : null}
				</div>
			) : null}

			{pending && writing ? (
				<div className="flex flex-col gap-1.5">
					<Label htmlFor={`${id}-reason`}>{labels.reason}</Label>
					<Textarea
						ref={reasonRef}
						id={`${id}-reason`}
						value={reason}
						readOnly={locked}
						onChange={(event) => setReason(event.target.value)}
						placeholder={labels.reasonPlaceholder}
						className="min-h-16"
					/>
				</div>
			) : null}

			{pending && !writing && rememberLabel !== undefined ? (
				<div className="flex items-center gap-2">
					<Checkbox
						id={`${id}-remember`}
						checked={remember}
						disabled={locked}
						onCheckedChange={(checked) => setRemember(checked === true)}
					/>
					<Label htmlFor={`${id}-remember`} className="py-1 font-normal leading-snug">
						{rememberLabel}
					</Label>
				</div>
			) : null}

			{pending ? (
				<div className="flex flex-wrap items-center justify-end gap-2">
					{writing ? (
						<>
							<Button {...lockProps} size="sm" variant="ghost" onClick={() => !locked && showReason(false)}>
								{labels.back}
							</Button>
							<Button {...lockProps} size="sm" variant="outline" onClick={reject}>
								{lock === "reject" ? labels.sending : rejectLabel}
							</Button>
						</>
					) : (
						<>
							<Button
								{...lockProps}
								ref={rejectRef}
								size="sm"
								variant="outline"
								onClick={() => {
									if (locked) return;
									if (askReason) showReason(true);
									else void reject();
								}}
							>
								{lock === "reject" ? labels.sending : rejectLabel}
							</Button>
							<Button
								{...lockProps}
								size="sm"
								variant={risk === "high" ? "destructive" : "default"}
								onClick={approve}
							>
								{lock === "approve" ? labels.sending : approveLabel}
							</Button>
						</>
					)}
				</div>
			) : (
				<p
					ref={resultRef}
					tabIndex={-1}
					className="m-0 flex items-center gap-1.5 rounded-sm font-medium focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
				>
					<ResultIcon approved={state === "approved"} />
					{state === "approved" ? labels.approved : labels.rejected}
				</p>
			)}

			{/* Always mounted, so a failure is announced when its text appears. */}
			<p role="alert" className="m-0 text-xs text-destructive empty:hidden">
				{pending && failed ? errorMessage : null}
			</p>
		</div>
	);
}

/**
 * Whether a value is a promise, from any library.
 * @returns `true` when it has a `then` method.
 */
function isThenable(value: unknown): value is PromiseLike<void> {
	return typeof value === "object" && value !== null && "then" in value && typeof value.then === "function";
}

/**
 * Whether focus can move inside the card without taking it from someone: it is
 * in the card, or fell back to the page or dialog around it.
 * @param content - An element inside the card
 * @returns `false` when the user is somewhere else, such as the message box.
 */
function isFocusFree(content: HTMLElement | null): boolean {
	const card = content?.parentElement;
	const active = document.activeElement;
	return !card || !active || active.contains(card) || card.contains(active);
}

/**
 * Prints arguments as JSON. What JSON would drop or refuse (`undefined`,
 * functions, big integers, maps, circular references) is written out, so the
 * user never approves something the card left out.
 * @returns Text for the arguments box, or `null` when it can't be read.
 */
function printArgs(args: unknown): string | null {
	if (typeof args === "string") return args;
	const parents: unknown[] = [];
	try {
		return JSON.stringify(
			args,
			function (this: unknown, _key: string, value: unknown) {
				if (typeof value === "bigint") return `${value}n`;
				if (typeof value === "number" && !Number.isFinite(value)) return String(value);
				if (value === undefined || typeof value === "function" || typeof value === "symbol") {
					return `[${typeof value === "function" ? `function ${value.name}` : String(value)}]`;
				}
				if (typeof value !== "object" || value === null) return value;
				while (parents.length > 0 && parents[parents.length - 1] !== this) parents.pop();
				if (parents.includes(value)) return "[circular]";
				const printed = value instanceof Map || value instanceof Set ? [...value] : value;
				parents.push(printed);
				return printed;
			},
			2,
		);
	} catch {
		return null;
	}
}

/**
 * Triangle for a high-risk call.
 * @returns A decorative icon.
 */
function WarningIcon() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.5"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="size-3.5 shrink-0"
		>
			<path d="M8 2l6.5 11.5h-13zM8 6.5v3M8 11.5h.01" />
		</svg>
	);
}

/**
 * Check or cross beside the decision.
 * @returns A decorative icon.
 */
function ResultIcon({ approved }: { approved: boolean }) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.5"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={cn("size-4 shrink-0", approved ? "text-foreground" : "text-destructive")}
		>
			<circle cx="8" cy="8" r="6" />
			<path d={approved ? "M5.5 8.25L7.25 10 10.5 6" : "M6 6l4 4M10 6l-4 4"} />
		</svg>
	);
}

export { Confirmation };
