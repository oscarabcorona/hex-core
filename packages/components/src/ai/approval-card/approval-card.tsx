"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Badge } from "../../primitives/badge/badge.js";
import { Button } from "../../primitives/button/button.js";
import { Label } from "../../primitives/label/label.js";
import { Textarea } from "../../primitives/textarea/textarea.js";

/** Where a request stands. */
export type ApprovalStatus = "pending" | "approved" | "changes-requested";

/** One fact the person needs before deciding, e.g. the cost cap. */
export interface ApprovalDetail {
	label: string;
	value: React.ReactNode;
}

export interface ApprovalCardProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
	/** What is asked, as a decision: "Approve the scope of the new website". */
	title: React.ReactNode;
	/** What happens after a yes, in one or two sentences. */
	description?: React.ReactNode;
	/** Who asks and when, e.g. "Build agent, 5 min ago". */
	meta?: React.ReactNode;
	/** Facts to decide on: cost cap, deadline, what is out of scope. */
	details?: ReadonlyArray<ApprovalDetail>;
	/** Longer material: a plan, a diff, a preview. */
	children?: React.ReactNode;
	/** Controlled by you; the card never marks itself approved. */
	status?: ApprovalStatus;
	/** Called on approve. */
	onApprove?: () => void;
	/** Called with the person's note. When omitted, the card offers approve only. */
	onRequestChange?: (note: string) => void;
	/** Disables the buttons while the answer is being saved. */
	busy?: boolean;
	/** `compact` for lists and menus. */
	density?: "default" | "compact";
	/** Text overrides, for translation or a more exact verb. */
	labels?: Partial<typeof DEFAULT_LABELS>;
}

const DEFAULT_LABELS = {
	approve: "Approve",
	requestChange: "Ask for a change",
	note: "What should change?",
	send: "Send",
	back: "Back",
	pending: "Needs your approval",
	approved: "Approved",
	changesRequested: "Change requested",
};

/**
 * One decision an agent needs from a person: what is asked, the facts to
 * decide on, then approve or ask for a change with a note. `Plan` shows the
 * steps an agent proposes; put a Plan in `children` when both are needed.
 * @returns An article with the request and its answer buttons.
 */
function ApprovalCard({
	title,
	description,
	meta,
	details = [],
	children,
	status = "pending",
	onApprove,
	onRequestChange,
	busy = false,
	density = "default",
	labels,
	className,
	...rest
}: ApprovalCardProps) {
	const text = { ...DEFAULT_LABELS, ...labels };
	const titleId = React.useId();
	const noteId = React.useId();
	const [asking, setAsking] = React.useState(false);
	const [note, setNote] = React.useState("");
	const noteRef = React.useRef<HTMLTextAreaElement>(null);
	const askRef = React.useRef<HTMLButtonElement>(null);
	const wasAsking = React.useRef(false);
	const pressed = React.useRef<HTMLButtonElement | null>(null);
	const wasBusy = React.useRef(busy);
	const compact = density === "compact";
	const pending = status === "pending";
	const padding = compact ? "px-4 py-3" : "p-5";

	// An answer ends the note. A request that returns to pending starts clean.
	if (!pending && (asking || note !== "")) {
		setAsking(false);
		setNote("");
	}

	// The note field and the buttons replace each other, so focus follows. After
	// an answer neither is there, and focus is the caller's to place.
	React.useEffect(() => {
		if (asking) noteRef.current?.focus();
		else if (wasAsking.current) askRef.current?.focus();
		wasAsking.current = asking;
	}, [asking]);

	// `busy` disables the button that was just pressed, and a disabled button
	// drops focus. When saving fails the card is still pending, so give focus
	// back, unless the person has moved on.
	React.useEffect(() => {
		const { activeElement, body } = document;
		if (wasBusy.current && !busy && pending && (activeElement === null || activeElement === body)) {
			pressed.current?.focus();
		}
		wasBusy.current = busy;
	}, [busy, pending]);

	const trimmed = note.trim();
	const send = (event: React.FormEvent) => {
		event.preventDefault();
		if (trimmed === "" || busy) return;
		onRequestChange?.(trimmed);
	};

	return (
		<article
			aria-labelledby={titleId}
			data-status={status}
			className={cn(
				"flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground",
				!compact && "shadow-sm",
				className,
			)}
			{...rest}
		>
			<div className={cn("flex flex-col", padding, compact ? "gap-2" : "gap-4")}>
				<div className="flex flex-col items-start gap-2">
					<Badge variant={status === "approved" ? "default" : "secondary"}>
						{pending ? text.pending : status === "approved" ? text.approved : text.changesRequested}
					</Badge>
					<h3
						id={titleId}
						className={cn(
							"text-pretty font-semibold text-foreground",
							compact ? "text-sm" : "text-lg tracking-tight",
						)}
					>
						{title}
					</h3>
					{meta ? <p className="text-xs text-muted-foreground">{meta}</p> : null}
					{description ? (
						<p className="text-pretty text-sm text-muted-foreground">{description}</p>
					) : null}
				</div>
				{details.length > 0 ? (
					<dl
						className={cn(
							"grid gap-x-6 gap-y-2 text-sm",
							compact ? "grid-cols-1" : "rounded-lg bg-muted/50 p-4 sm:grid-cols-2",
						)}
					>
						{details.map((detail) => (
							<div
								key={detail.label}
								className={cn("flex min-w-0", compact ? "justify-between gap-4" : "flex-col gap-0.5")}
							>
								<dt className="text-muted-foreground">{detail.label}</dt>
								<dd className="font-medium text-foreground">{detail.value}</dd>
							</div>
						))}
					</dl>
				) : null}
				{children}
			</div>
			{pending && (onApprove || onRequestChange) ? (
				<div className={cn("border-t border-border bg-muted/30", padding)}>
					{asking ? (
						<form onSubmit={send} className="flex flex-col gap-3">
							<div className="flex flex-col gap-2">
								<Label htmlFor={noteId}>{text.note}</Label>
								<Textarea
									ref={noteRef}
									id={noteId}
									rows={3}
									value={note}
									disabled={busy}
									onChange={(event) => setNote(event.currentTarget.value)}
								/>
							</div>
							<div className="flex flex-wrap gap-2">
								<Button
									type="submit"
									size="sm"
									loading={busy}
									disabled={busy || trimmed === ""}
									onClick={(event) => {
										pressed.current = event.currentTarget;
									}}
								>
									{text.send}
								</Button>
								<Button
									type="button"
									size="sm"
									variant="ghost"
									disabled={busy}
									onClick={() => setAsking(false)}
								>
									{text.back}
								</Button>
							</div>
						</form>
					) : (
						<div className="flex flex-wrap gap-2">
							{onApprove ? (
								<Button
									size="sm"
									loading={busy}
									onClick={(event) => {
										pressed.current = event.currentTarget;
										onApprove();
									}}
								>
									{text.approve}
								</Button>
							) : null}
							{onRequestChange ? (
								<Button
									ref={askRef}
									size="sm"
									variant="outline"
									disabled={busy}
									onClick={() => setAsking(true)}
								>
									{text.requestChange}
								</Button>
							) : null}
						</div>
					)}
				</div>
			) : null}
		</article>
	);
}

export { ApprovalCard };
