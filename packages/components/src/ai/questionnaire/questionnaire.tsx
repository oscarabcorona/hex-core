"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { Checkbox } from "../../primitives/checkbox/checkbox.js";
import { Input } from "../../primitives/input/input.js";
import { RadioGroup, RadioGroupItem } from "../../primitives/radio-group/radio-group.js";
import { Textarea } from "../../primitives/textarea/textarea.js";

/** One choice of a question. */
export interface QuestionnaireOption {
	/** What the answer holds. Unique within the question. */
	value: string;
	/** What the user reads. */
	label: string;
	/** One line of help under the label. */
	description?: string;
}

/** Fields every kind of question has. */
export interface QuestionnaireQuestionBase {
	/** Unique id. The answers are keyed by it. */
	id: string;
	/** The question itself. */
	label: string;
	/** One line of help under the question. */
	description?: string;
	/** Whether it must be answered. Optional questions can be skipped. */
	required?: boolean;
}

/** A question with a list of choices, answered with one or with several of them. */
export interface QuestionnaireChoiceQuestion extends QuestionnaireQuestionBase {
	/** `single` takes one choice, `multiple` takes several. */
	type: "single" | "multiple";
	/** The choices. */
	options: QuestionnaireOption[];
	/** Adds a choice that opens a text field. */
	allowOther?: boolean;
	/** Text of that extra choice. Defaults to "Other". */
	otherLabel?: string;
	/** Most choices a `multiple` question takes. */
	maxSelected?: number;
}

/** A question answered in the user's own words. */
export interface QuestionnaireTextQuestion extends QuestionnaireQuestionBase {
	/** Marks a free-text question. */
	type: "text";
	/** Hint inside the empty field. */
	placeholder?: string;
}

/** One question. Plain data, so a model can write it as JSON. */
export type QuestionnaireQuestion = QuestionnaireChoiceQuestion | QuestionnaireTextQuestion;

/** The answer to one question. `other` holds the text of the "other" choice, when picked. */
export type QuestionnaireAnswer =
	| { type: "single"; value: string | null; other?: string }
	| { type: "multiple"; values: string[]; other?: string }
	| { type: "text"; value: string }
	| { type: "skipped" };

/** Answers by question id. */
export type QuestionnaireAnswers = Record<string, QuestionnaireAnswer>;

/** Texts that the component writes on its own. Replace them to translate it. */
export interface QuestionnaireLabels {
	/** Button to the previous question. */
	back: string;
	/** Button that leaves an optional question out. */
	skip: string;
	/** Button to the next question. */
	next: string;
	/** Text of the submit button while the answers are sent. */
	sending: string;
	/** Mark after the label of an optional question. */
	optional: string;
	/** Which question is shown, such as "2 of 5". */
	progress: (step: number, total: number) => string;
	/** Help under a question that takes a limited number of choices. */
	limit: (max: number) => string;
	/** Text of the extra choice, when the question has no `otherLabel`. */
	other: string;
	/** Hint inside the field of the extra choice. */
	otherPlaceholder: string;
	/** Problem: the extra choice is picked and its field is empty. */
	missingOther: string;
	/** Problem: a required text question is empty. */
	missingText: string;
	/** Problem: a required choice question has no choice. */
	missingChoice: string;
	/** Name of the summary. */
	summary: string;
	/** Shown in the summary for a question without an answer. */
	skipped: string;
}

/** Props of {@link Questionnaire}. */
export interface QuestionnaireProps
	extends Omit<React.HTMLAttributes<HTMLElement>, "onSubmit" | "children" | "title"> {
	/** Ref to the root element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
	/**
	 * Id of this set of questions, such as the tool call id. Pass it when one
	 * card shows one set after another: a new id starts over, and an answer still
	 * on its way for the old id is ignored.
	 */
	requestId?: string;
	/** The questions, in order. Run model output through {@link parseQuestionnaire} first. */
	questions: readonly QuestionnaireQuestion[];
	/** Heading of the card and its accessible name. Defaults to "Questions". */
	title?: string;
	/** `step` asks one question at a time, `all` shows them together. Defaults to `step`. */
	mode?: "step" | "all";
	/** Answers so far. Pass together with `onAnswersChange` to control them. */
	answers?: QuestionnaireAnswers;
	/** First answers when uncontrolled, for example a suggested choice. */
	defaultAnswers?: QuestionnaireAnswers;
	/** Called with every answer after each change. */
	onAnswersChange?: (answers: QuestionnaireAnswers) => void;
	/**
	 * Called with one answer per question once the user finishes. Unanswered
	 * optional questions arrive as `{ type: "skipped" }`. Return a promise to lock
	 * the form until it settles. If it throws or rejects, the form stays open and
	 * can be sent again. After a success it stays locked, also when a controlled
	 * `submitted` is still `false`.
	 */
	onSubmit?: (answers: QuestionnaireAnswers) => void | PromiseLike<void>;
	/** Whether it is finished: shows the summary. Pass it to control that, or for old conversations. */
	submitted?: boolean;
	/** Locks every control. */
	disabled?: boolean;
	/** Text of the last button. Defaults to "Submit". */
	submitLabel?: string;
	/** Shown when `onSubmit` rejects. */
	errorMessage?: string;
	/** Replacement texts for translation. */
	labels?: Partial<QuestionnaireLabels>;
}

const DEFAULT_LABELS: QuestionnaireLabels = {
	back: "Back",
	skip: "Skip",
	next: "Next",
	sending: "Sending…",
	optional: "(optional)",
	progress: (step, total) => `${step} of ${total}`,
	limit: (max) => `Choose up to ${max}.`,
	other: "Other",
	otherPlaceholder: "Write your answer",
	missingOther: "Write your answer in the text field.",
	missingText: "Write an answer to continue.",
	missingChoice: "Choose an answer to continue.",
	summary: "Your answers",
	skipped: "Skipped",
};

/** Most questions {@link parseQuestionnaire} keeps. */
const MAX_QUESTIONS = 50;
/** Most choices {@link parseQuestionnaire} keeps per question. */
const MAX_OPTIONS = 100;
/** Names models use for a question that takes several choices. */
const MULTIPLE = /^(multi|checkbox)/i;
const NO_PROBLEMS: ReadonlyMap<string, string> = new Map();
const NO_ANSWERS: QuestionnaireAnswers = {};
const OTHER = "other";
/**
 * Keeps an option whose value is "other" apart from the extra choice.
 * @returns The value the radio button carries.
 */
const optionKey = (value: string) => `option:${value}`;

/**
 * Tells a plain object from arrays, null and primitives.
 * @returns Whether its fields can be read.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Reads a field that should hold text. Numbers count: models write `"value": 1`.
 * @returns The text, or undefined when it is missing or blank.
 */
function readText(value: unknown): string | undefined {
	const text = typeof value === "number" ? String(value) : value;
	return typeof text === "string" && text.trim() !== "" ? text : undefined;
}

/**
 * Reads one choice, given as text, a number or an object.
 * @returns The option, or null when it has no label.
 */
function parseOption(raw: unknown): QuestionnaireOption | null {
	const text = readText(raw);
	if (text !== undefined) return { value: text, label: text };
	if (!isRecord(raw)) return null;
	const label = readText(raw.label) ?? readText(raw.value);
	const value = readText(raw.value) ?? label;
	if (label === undefined || value === undefined) return null;
	const description = readText(raw.description);
	return { value, label, ...(description === undefined ? {} : { description }) };
}

/**
 * Whether a value is a promise, from any library.
 * @returns `true` when it has a `then` method.
 */
function isThenable(value: unknown): value is PromiseLike<void> {
	return typeof value === "object" && value !== null && "then" in value && typeof value.then === "function";
}

/**
 * Reads one question of unknown shape.
 * @param raw - The question as the model wrote it
 * @param fallbackId - Id for a question without one
 * @returns The question, or null when it has no label.
 */
function parseQuestion(raw: unknown, fallbackId: string): QuestionnaireQuestion | null {
	if (!isRecord(raw)) return null;
	const label = readText(raw.label);
	if (label === undefined) return null;
	const description = readText(raw.description);
	const base = {
		id: readText(raw.id) ?? fallbackId,
		label,
		required: raw.required === true,
		...(description === undefined ? {} : { description }),
	};

	const byValue = new Map<string, QuestionnaireOption>();
	for (const item of Array.isArray(raw.options) ? raw.options : []) {
		if (byValue.size === MAX_OPTIONS) break;
		const option = parseOption(item);
		if (option && !byValue.has(option.value)) byValue.set(option.value, option);
	}
	const options = [...byValue.values()];
	// A choice without choices can't be answered, so it becomes a text question.
	if (raw.type === "text" || options.length === 0) {
		const placeholder = readText(raw.placeholder);
		return { ...base, type: "text", ...(placeholder === undefined ? {} : { placeholder }) };
	}
	const otherLabel = readText(raw.otherLabel);
	const max = raw.maxSelected;
	const multiple = typeof raw.type === "string" && MULTIPLE.test(raw.type);
	return {
		...base,
		type: multiple ? "multiple" : "single",
		options,
		allowOther: raw.allowOther === true,
		...(otherLabel === undefined ? {} : { otherLabel }),
		...(typeof max === "number" && max >= 1 ? { maxSelected: Math.floor(max) } : {}),
	};
}

/**
 * Turns model output into questions that are safe to render. Accepts a JSON
 * string, an array of questions, or an object with a `questions` array. Fills in
 * a missing id or type, accepts plain strings and numbers as options, and drops
 * what it can't use, so a half-valid answer still gives a usable form.
 *
 * A type that starts with "multi" or "checkbox" becomes `multiple`. Any other
 * unknown type becomes `single` with options and `text` without them. Keeps the
 * first 50 questions and the first 100 options of each. Of questions that share
 * an id, the first one stays.
 * @param input - Tool arguments or model output of unknown shape.
 * @returns The usable questions with unique ids. Empty when there are none.
 * @example
 * parseQuestionnaire('[{"label":"Which size?","options":["S","M","L"]}]');
 */
function parseQuestionnaire(input: unknown): QuestionnaireQuestion[] {
	let data = input;
	if (typeof data === "string") {
		try {
			data = JSON.parse(data);
		} catch {
			return [];
		}
	}
	const list = isRecord(data) ? data.questions : data;
	if (!Array.isArray(list)) return [];
	const taken = new Set(list.map((raw: unknown) => (isRecord(raw) ? readText(raw.id) : undefined)));
	const questions = new Map<string, QuestionnaireQuestion>();
	for (const [index, raw] of list.entries()) {
		if (questions.size === MAX_QUESTIONS) break;
		let number = index + 1;
		while (taken.has(`question-${number}`)) number += 1;
		const question = parseQuestion(raw, `question-${number}`);
		if (!question || questions.has(question.id)) continue;
		taken.add(question.id);
		questions.set(question.id, question);
	}
	return [...questions.values()];
}

/**
 * Reads an answer, ignoring one whose type belongs to another kind of question.
 * @returns The answer, or undefined when there is none.
 */
function getAnswer(answers: QuestionnaireAnswers, question: QuestionnaireQuestion): QuestionnaireAnswer | undefined {
	const answer = Object.hasOwn(answers, question.id) ? answers[question.id] : undefined;
	return answer?.type === question.type || answer?.type === "skipped" ? answer : undefined;
}

/**
 * What is still wrong with an answer, or null when it can be sent.
 * @returns A sentence for the user, or null.
 */
function getProblem(
	question: QuestionnaireQuestion,
	answer: QuestionnaireAnswer | undefined,
	labels: QuestionnaireLabels,
): string | null {
	if (answer !== undefined && "other" in answer && answer.other !== undefined && answer.other.trim() === "") {
		return labels.missingOther;
	}
	if (question.required !== true || isAnswered(answer)) return null;
	return question.type === "text" ? labels.missingText : labels.missingChoice;
}

/**
 * Tells a real answer from an empty or skipped one.
 * @returns Whether the question counts as answered.
 */
function isAnswered(answer: QuestionnaireAnswer | undefined): boolean {
	if (answer === undefined || answer.type === "skipped") return false;
	if (answer.type === "text") return answer.value.trim() !== "";
	if ((answer.other ?? "").trim() !== "") return true;
	return answer.type === "single" ? answer.value !== null : answer.values.length > 0;
}

/**
 * One entry per question, trimmed, with `skipped` for what was left out.
 * @returns The answers to hand to `onSubmit`.
 */
function finish(questions: readonly QuestionnaireQuestion[], answers: QuestionnaireAnswers): QuestionnaireAnswers {
	return Object.fromEntries(
		questions.map((question): [string, QuestionnaireAnswer] => {
			const answer = getAnswer(answers, question);
			if (answer === undefined || answer.type === "skipped" || !isAnswered(answer)) return [question.id, { type: "skipped" }];
			if (answer.type === "text") return [question.id, { type: "text", value: answer.value.trim() }];
			return [question.id, answer.other === undefined ? answer : { ...answer, other: answer.other.trim() }];
		}),
	);
}

/**
 * The answer in words, for the summary. Null when it was skipped.
 * @returns Text for the summary, or null.
 */
function describeAnswer(question: QuestionnaireQuestion, answer: QuestionnaireAnswer | undefined): string | null {
	if (answer === undefined || answer.type === "skipped" || !isAnswered(answer)) return null;
	if (answer.type === "text") return answer.value.trim();
	const values = answer.type === "multiple" ? answer.values : answer.value === null ? [] : [answer.value];
	const options = question.type === "text" ? [] : question.options;
	const labels = values.map((value) => options.find((option) => option.value === value)?.label ?? value);
	if (answer.other !== undefined) labels.push(answer.other.trim());
	return labels.join(", ");
}

/**
 * Lets an assistant ask structured questions inside the chat: one choice,
 * several choices, free text, and "other". Asks one at a time or all together,
 * then turns into a summary. The questions are plain JSON.
 * @example
 * <Questionnaire
 *   title="Before I start"
 *   questions={[
 *     { id: "size", type: "single", label: "How big is the team?", options: [
 *       { value: "s", label: "1 to 10" }, { value: "l", label: "More than 10" },
 *     ] },
 *     { id: "goal", type: "text", label: "What should the report answer?" },
 *   ]}
 *   onSubmit={(answers) => sendToolResult(callId, answers)}
 * />
 * @returns A form, or the summary once it is submitted. Nothing without questions.
 */
function Questionnaire({ requestId, ...props }: QuestionnaireProps) {
	// New questions get a new card, so no answer or promise of the old ones can reach them.
	return <QuestionnaireCard key={requestId} {...props} />;
}

/**
 * The card for one set of questions.
 * @returns The form or the summary.
 */
function QuestionnaireCard({
	questions,
	title = "Questions",
	mode = "step",
	answers: controlledAnswers,
	defaultAnswers = NO_ANSWERS,
	onAnswersChange,
	onSubmit,
	submitted: controlledSubmitted,
	disabled = false,
	submitLabel = "Submit",
	errorMessage = "Your answers could not be sent. Try again.",
	labels: labelsProp,
	className,
	ref,
	...props
}: Omit<QuestionnaireProps, "requestId">) {
	const labels = { ...DEFAULT_LABELS, ...labelsProp };
	const id = React.useId();
	const [internalAnswers, setInternalAnswers] = React.useState(defaultAnswers);
	const answers = controlledAnswers ?? internalAnswers;
	const [internalSubmitted, setInternalSubmitted] = React.useState(false);
	const submitted = controlledSubmitted ?? internalSubmitted;
	const [stepIndex, setStepIndex] = React.useState(0);
	const [problems, setProblems] = React.useState(NO_PROBLEMS);
	// "sent" went through while the parent still says it is not submitted.
	const [lock, setLock] = React.useState<"sending" | "sent" | null>(null);
	const [failed, setFailed] = React.useState(false);

	const lockedRef = React.useRef(false);
	const attemptRef = React.useRef(0);
	const formRef = React.useRef<HTMLFormElement>(null);
	const summaryRef = React.useRef<HTMLDListElement>(null);
	const legendRefs = React.useRef(new Map<string, HTMLElement>());
	/** Question id to focus after the next render, or `true` for the summary. */
	const focusRef = React.useRef<string | true | null>(null);

	// Once finished, a parent that opens it again gets a working form.
	React.useEffect(() => {
		if (!submitted) return;
		attemptRef.current += 1;
		lockedRef.current = false;
		setLock(null);
	}, [submitted]);

	React.useEffect(() => {
		const target = focusRef.current;
		if (target === null) return;
		const element = target === true ? summaryRef.current : legendRefs.current.get(target);
		if (!element) return;
		focusRef.current = null;
		// Leave focus alone when the user moved on, for example to the message box.
		const card = element.closest("section");
		const active = document.activeElement;
		if (!card || !active || active.contains(card) || card.contains(active)) element.focus();
	});

	const lastIndex = questions.length - 1;
	const step = Math.min(stepIndex, lastIndex);
	const current = questions[step];
	if (current === undefined) return null;

	const shown = mode === "all" ? questions : [current];
	const isLast = mode === "all" || step === lastIndex;
	const busy = lock === "sending";
	const locked = disabled || lock !== null;

	const setAnswer = (question: QuestionnaireQuestion, answer: QuestionnaireAnswer) => {
		const next = { ...answers, [question.id]: answer };
		if (controlledAnswers === undefined) setInternalAnswers(next);
		setProblems((known) => new Map([...known].filter(([key]) => key !== question.id)));
		onAnswersChange?.(next);
		return next;
	};

	const goTo = (index: number) => {
		focusRef.current = questions[index]?.id ?? null;
		setStepIndex(index);
	};

	const submit = async (latest: QuestionnaireAnswers) => {
		if (lockedRef.current) return;
		// Questions on other steps are checked too: they may have been added or changed since.
		const found = questions.flatMap((question) => {
			const problem = getProblem(question, getAnswer(latest, question), labels);
			return problem === null ? [] : [{ question, problem }];
		});
		const first = found[0];
		if (first) {
			setProblems(new Map(found.map(({ question, problem }) => [question.id, problem])));
			goTo(questions.indexOf(first.question));
			return;
		}
		lockedRef.current = true;
		attemptRef.current += 1;
		const attempt = attemptRef.current;
		setFailed(false);
		try {
			const result = onSubmit?.(finish(questions, latest));
			if (isThenable(result)) {
				setLock("sending");
				await result;
			}
			setInternalSubmitted(true);
			if (attemptRef.current !== attempt) return;
			focusRef.current = true;
			// The lock stays: a parent that is slow to change `submitted` must not get the answers twice.
			setLock("sent");
		} catch {
			setFailed(true);
			if (attemptRef.current !== attempt) return;
			lockedRef.current = false;
			setLock(null);
			// A field that was locked while sending has lost focus to the page or dialog around it.
			if (document.activeElement?.contains(formRef.current)) focusRef.current = current.id;
		}
	};

	const next = (latest: QuestionnaireAnswers) => {
		if (isLast) {
			void submit(latest);
			return;
		}
		const problem = getProblem(current, getAnswer(latest, current), labels);
		if (problem !== null) {
			focusRef.current = current.id;
			setProblems(new Map(problems).set(current.id, problem));
			return;
		}
		goTo(step + 1);
	};

	const heading = (
		<p id={`${id}-title`} className="m-0 font-medium">
			{title}
		</p>
	);
	const rootProps = {
		ref,
		"aria-labelledby": `${id}-title`,
		"data-state": submitted ? "submitted" : "open",
		className: cn(
			"flex w-full flex-col gap-[var(--space-4,1rem)] rounded-md border border-border bg-card p-[var(--space-4,1rem)] text-sm text-card-foreground",
			className,
		),
		...props,
	};

	if (submitted) {
		return (
			<section {...rootProps}>
				{heading}
				<dl
					ref={summaryRef}
					tabIndex={-1}
					aria-label={labels.summary}
					className="m-0 flex flex-col gap-[var(--space-3,0.75rem)] rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
				>
					{questions.map((question) => {
						const text = describeAnswer(question, getAnswer(answers, question));
						return (
							<div key={question.id}>
								<dt className="text-xs text-muted-foreground">{question.label}</dt>
								<dd className={cn("m-0 whitespace-pre-wrap break-words", text === null && "text-muted-foreground")}>
									{text ?? labels.skipped}
								</dd>
							</div>
						);
					})}
				</dl>
			</section>
		);
	}

	return (
		<section {...rootProps}>
			<div className="flex items-baseline justify-between gap-3">
				{heading}
				{mode === "step" && questions.length > 1 ? (
					<span className="shrink-0 text-xs tabular-nums text-muted-foreground">
						{labels.progress(step + 1, questions.length)}
					</span>
				) : null}
			</div>
			<form
				ref={formRef}
				noValidate
				aria-labelledby={`${id}-title`}
				aria-busy={busy || undefined}
				className="flex flex-col gap-[var(--space-4,1rem)]"
				onSubmit={(event) => {
					event.preventDefault();
					// In a portal or a nested form the event would also reach the outer form.
					event.stopPropagation();
					if (!locked) next(answers);
				}}
			>
				{shown.map((question) => (
					<QuestionField
						key={question.id}
						question={question}
						answer={getAnswer(answers, question)}
						problem={problems.get(question.id)}
						labels={labels}
						disabled={locked}
						onAnswer={(answer) => setAnswer(question, answer)}
						legendRef={(element) => {
							if (element) legendRefs.current.set(question.id, element);
							else legendRefs.current.delete(question.id);
						}}
					/>
				))}
				{/* Always mounted, so a failure is announced when its text appears. */}
				<p role="alert" className="m-0 text-xs text-destructive empty:hidden">
					{failed ? errorMessage : null}
				</p>
				<div className="flex flex-wrap items-center gap-2">
					{mode === "step" && step > 0 ? (
						<Button type="button" size="sm" variant="ghost" disabled={locked} onClick={() => goTo(step - 1)}>
							{labels.back}
						</Button>
					) : null}
					<div className="ms-auto flex items-center gap-2">
						{mode === "step" && current.required !== true ? (
							<Button
								type="button"
								size="sm"
								variant="ghost"
								disabled={locked}
								onClick={() => next(setAnswer(current, { type: "skipped" }))}
							>
								{labels.skip}
							</Button>
						) : null}
						<Button type="submit" size="sm" disabled={disabled} aria-disabled={lock !== null || undefined} className="aria-disabled:opacity-50">
							{busy ? labels.sending : isLast ? submitLabel : labels.next}
						</Button>
					</div>
				</div>
			</form>
		</section>
	);
}

interface QuestionFieldProps {
	question: QuestionnaireQuestion;
	answer: QuestionnaireAnswer | undefined;
	problem: string | undefined;
	labels: QuestionnaireLabels;
	disabled: boolean;
	onAnswer: (answer: QuestionnaireAnswer) => void;
	legendRef: (element: HTMLElement | null) => void;
}

/**
 * One question with its help, control and problem.
 * @returns The labeled control.
 */
function QuestionField({ question, answer, problem, labels, disabled, onAnswer, legendRef }: QuestionFieldProps) {
	const id = React.useId();
	const required = question.required === true;
	const limit = question.type === "multiple" ? question.maxSelected : undefined;
	const hints = [
		question.description !== undefined ? `${id}-description` : null,
		limit !== undefined ? `${id}-limit` : null,
		problem !== undefined ? `${id}-problem` : null,
	].filter((hint) => hint !== null);
	const aria = {
		"aria-labelledby": `${id}-label`,
		"aria-describedby": hints.length > 0 ? hints.join(" ") : undefined,
	};
	const choice = { aria, labels, disabled, onAnswer, invalid: problem !== undefined };

	return (
		<div className="flex flex-col gap-[var(--space-2,0.5rem)]">
			<div>
				<p
					ref={legendRef}
					id={`${id}-label`}
					tabIndex={-1}
					className="m-0 rounded-sm font-medium leading-snug focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
				>
					{question.label}
					{required ? null : <span className="font-normal text-muted-foreground"> {labels.optional}</span>}
				</p>
				{question.description !== undefined ? (
					<p id={`${id}-description`} className="m-0 text-xs text-muted-foreground">
						{question.description}
					</p>
				) : null}
				{limit !== undefined ? (
					<p id={`${id}-limit`} className="m-0 text-xs text-muted-foreground">
						{labels.limit(limit)}
					</p>
				) : null}
			</div>
			{question.type === "text" ? (
				<Textarea
					{...aria}
					rows={3}
					aria-required={required}
					aria-invalid={problem !== undefined || undefined}
					placeholder={question.placeholder}
					disabled={disabled}
					value={answer?.type === "text" ? answer.value : ""}
					onChange={(event) => onAnswer({ type: "text", value: event.target.value })}
				/>
			) : question.type === "single" ? (
				<SingleChoice {...choice} answer={answer?.type === "single" ? answer : undefined} question={question} />
			) : (
				<MultipleChoice {...choice} answer={answer?.type === "multiple" ? answer : undefined} question={question} />
			)}
			<p id={`${id}-problem`} role="alert" className="m-0 text-xs text-destructive empty:hidden">
				{problem}
			</p>
		</div>
	);
}

interface ChoiceProps<T extends "single" | "multiple"> {
	question: QuestionnaireChoiceQuestion;
	answer: Extract<QuestionnaireAnswer, { type: T }> | undefined;
	invalid: boolean;
	labels: QuestionnaireLabels;
	disabled: boolean;
	onAnswer: (answer: QuestionnaireAnswer) => void;
	aria: { "aria-labelledby": string; "aria-describedby": string | undefined };
}

/**
 * The choices of a `single` question.
 * @returns A radio group.
 */
function SingleChoice({ question, answer, invalid, labels: texts, disabled, onAnswer, aria }: ChoiceProps<"single">) {
	const other = answer?.other;
	const selected = other !== undefined ? OTHER : answer && answer.value !== null ? optionKey(answer.value) : "";
	return (
		<RadioGroup
			{...aria}
			aria-required={question.required === true}
			aria-invalid={invalid || undefined}
			disabled={disabled}
			value={selected}
			onValueChange={(key) => {
				const option = question.options.find(({ value }) => optionKey(value) === key);
				onAnswer(option ? { type: "single", value: option.value } : { type: "single", value: null, other: "" });
			}}
		>
			{question.options.map((option) => (
				<ChoiceRow
					key={option.value}
					option={option}
					disabled={disabled}
					render={(labels) => <RadioGroupItem {...labels} value={optionKey(option.value)} />}
				/>
			))}
			{question.allowOther === true ? (
				<OtherChoice
					question={question}
					text={other}
					labels={texts}
					disabled={disabled}
					invalid={invalid}
					render={(labels) => <RadioGroupItem {...labels} value={OTHER} />}
					onText={(text) => onAnswer({ type: "single", value: null, other: text })}
				/>
			) : null}
		</RadioGroup>
	);
}

/**
 * The choices of a `multiple` question.
 * @returns A group of checkboxes.
 */
function MultipleChoice({ question, answer, invalid, labels: texts, disabled, onAnswer, aria }: ChoiceProps<"multiple">) {
	const values = answer?.values ?? [];
	const other = answer?.other;
	const count = values.length + (other === undefined ? 0 : 1);
	const full = question.maxSelected !== undefined && count >= question.maxSelected;
	const change = (nextValues: string[], nextOther: string | undefined) =>
		onAnswer({ type: "multiple", values: nextValues, ...(nextOther === undefined ? {} : { other: nextOther }) });

	return (
		<div role="group" {...aria} className="grid gap-[var(--gap-sm,0.5rem)]">
			{question.options.map((option) => {
				const checked = values.includes(option.value);
				const blocked = disabled || (full && !checked);
				return (
					<ChoiceRow
						key={option.value}
						option={option}
						disabled={blocked}
						render={(labels) => (
							<Checkbox
								{...labels}
								checked={checked}
								disabled={blocked}
								aria-invalid={invalid || undefined}
								onCheckedChange={(now) => {
									// Rebuilt from the options, so the order never depends on the clicks.
									const nextValues = question.options
										.map(({ value }) => value)
										.filter((value) => (value === option.value ? now === true : values.includes(value)));
									change(nextValues, other);
								}}
							/>
						)}
					/>
				);
			})}
			{question.allowOther === true ? (
				<OtherChoice
					question={question}
					text={other}
					labels={texts}
					disabled={disabled || (full && other === undefined)}
					invalid={invalid}
					render={(labels) => (
						<Checkbox
							{...labels}
							checked={other !== undefined}
							disabled={disabled || (full && other === undefined)}
							aria-invalid={invalid || undefined}
							onCheckedChange={(now) => change(values, now === true ? "" : undefined)}
						/>
					)}
					onText={(text) => change(values, text)}
				/>
			) : null}
		</div>
	);
}

interface ControlLabels {
	id: string;
	"aria-describedby": string | undefined;
	className: string;
}

interface ChoiceRowProps {
	option: Pick<QuestionnaireOption, "label" | "description">;
	disabled: boolean;
	/** Draws the radio or the checkbox with the ids that tie it to its label. */
	render: (labels: ControlLabels) => React.ReactNode;
}

/**
 * One choice as a row that can be clicked anywhere.
 * @returns The control with its label and help.
 */
function ChoiceRow({ option, disabled, render }: ChoiceRowProps) {
	const id = React.useId();
	const hasHelp = option.description !== undefined;
	return (
		<div
			className={cn(
				"relative flex items-start gap-[var(--space-3,0.75rem)] rounded-md border border-input bg-background px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)]",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-foreground/[0.04]",
				disabled ? "opacity-60" : "hover:border-ring/50 hover:shadow-sm",
			)}
		>
			{render({ id, "aria-describedby": hasHelp ? `${id}-help` : undefined, className: "mt-0.5 shrink-0" })}
			<div className="min-w-0">
				{/* The label covers the whole row, so all of it can be clicked. */}
				<label
					htmlFor={id}
					className={cn("block leading-snug before:absolute before:inset-0 before:content-['']", disabled ? "cursor-not-allowed" : "cursor-pointer")}
				>
					{option.label}
				</label>
				{hasHelp ? (
					<p id={`${id}-help`} className="m-0 text-xs text-muted-foreground">
						{option.description}
					</p>
				) : null}
			</div>
		</div>
	);
}

interface OtherChoiceProps {
	question: QuestionnaireChoiceQuestion;
	/** What was typed, or undefined while the choice is not picked. */
	text: string | undefined;
	labels: QuestionnaireLabels;
	disabled: boolean;
	invalid: boolean;
	render: ChoiceRowProps["render"];
	onText: (text: string) => void;
}

/**
 * The extra choice, with its text field once it is picked.
 * @returns The choice row and the field.
 */
function OtherChoice({ question, text, labels, disabled, invalid, render, onText }: OtherChoiceProps) {
	const label = question.otherLabel ?? labels.other;
	return (
		<div className="grid gap-[var(--gap-sm,0.5rem)]">
			<ChoiceRow option={{ label }} disabled={disabled} render={render} />
			{text === undefined ? null : (
				<Input
					aria-label={`${label}: ${question.label}`}
					aria-invalid={(invalid && text.trim() === "") || undefined}
					placeholder={labels.otherPlaceholder}
					disabled={disabled}
					value={text}
					onChange={(event) => onText(event.target.value)}
				/>
			)}
		</div>
	);
}

export { Questionnaire, parseQuestionnaire };
