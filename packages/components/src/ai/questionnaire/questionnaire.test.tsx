import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
	Questionnaire,
	parseQuestionnaire,
	type QuestionnaireAnswers,
	type QuestionnaireQuestion,
} from "./questionnaire.js";

const SIZE: QuestionnaireQuestion = {
	id: "size",
	type: "single",
	label: "How big?",
	required: true,
	options: [
		{ value: "s", label: "Small", description: "1 to 10" },
		{ value: "l", label: "Large" },
	],
};
const TOPICS: QuestionnaireQuestion = {
	id: "topics",
	type: "multiple",
	label: "Which topics?",
	options: [
		{ value: "a", label: "Alpha" },
		{ value: "b", label: "Beta" },
		{ value: "c", label: "Gamma" },
	],
};
const NOTES: QuestionnaireQuestion = { id: "notes", type: "text", label: "Notes?", placeholder: "Anything" };
const ALL = [SIZE, TOPICS, NOTES];

const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("Questionnaire in steps", () => {
	it("asks one question at a time and submits typed answers", async () => {
		const onSubmit = vi.fn();
		render(<Questionnaire title="Setup" questions={ALL} onSubmit={onSubmit} />);
		expect(screen.getByRole("region", { name: "Setup" })).toBeInTheDocument();
		expect(screen.getByText("1 of 3")).toBeInTheDocument();
		expect(screen.queryByText("Which topics?")).toBeNull();

		await userEvent.click(screen.getByRole("radio", { name: "Large" }));
		await click("Next");
		expect(screen.getByText(/Which topics/)).toHaveFocus();
		await userEvent.click(screen.getByRole("checkbox", { name: "Gamma" }));
		await userEvent.click(screen.getByRole("checkbox", { name: "Alpha" }));
		await click("Next");
		await userEvent.type(screen.getByRole("textbox", { name: /Notes/ }), " Hi ");
		await click("Submit");

		expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
			size: { type: "single", value: "l" },
			topics: { type: "multiple", values: ["a", "c"] },
			notes: { type: "text", value: "Hi" },
		});
		const summary = screen.getByLabelText("Your answers");
		expect(summary).toHaveFocus();
		expect(within(summary).getAllByRole("definition").map((item) => item.textContent)).toEqual(["Large", "Alpha, Gamma", "Hi"]);
	});

	it("holds back on a required question, says why, and clears it once answered", async () => {
		render(<Questionnaire questions={ALL} />);
		expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
		await click("Next");
		const group = screen.getByRole("radiogroup", { name: "How big?" });
		expect(group).toHaveAccessibleDescription("Choose an answer to continue.");
		expect(group).toHaveAttribute("aria-invalid", "true");
		expect(screen.getByText("How big?")).toHaveFocus();
		await userEvent.click(screen.getByText("Small"));
		expect(screen.queryByText("Choose an answer to continue.")).toBeNull();
		await click("Next");
		expect(screen.getByText("2 of 3")).toBeInTheDocument();
	});

	it("goes back without losing the answer", async () => {
		render(<Questionnaire questions={ALL} />);
		expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
		await userEvent.click(screen.getByRole("radio", { name: "Small" }));
		await click("Next");
		await click("Back");
		expect(screen.getByRole("radio", { name: "Small" })).toBeChecked();
		expect(screen.getByText("How big?")).toHaveFocus();
	});

	it("skips optional questions, on the last step too", async () => {
		const onSubmit = vi.fn();
		render(<Questionnaire questions={[TOPICS, NOTES]} onSubmit={onSubmit} />);
		await userEvent.click(screen.getByRole("checkbox", { name: "Beta" }));
		await click("Skip");
		await userEvent.type(screen.getByRole("textbox"), "thrown away");
		await click("Skip");
		expect(onSubmit).toHaveBeenCalledWith({ topics: { type: "skipped" }, notes: { type: "skipped" } });
		expect(screen.getAllByText("Skipped")).toHaveLength(2);
	});

	it("chooses with the arrow keys", async () => {
		render(<Questionnaire questions={[SIZE]} />);
		await userEvent.tab();
		// The radio group moves focus after a tick, while the key is still down.
		await userEvent.keyboard("{ArrowDown>}");
		await waitFor(() => expect(screen.getByRole("radio", { name: "Large" })).toBeChecked());
		await userEvent.keyboard("{/ArrowDown}");
	});

	it("submits from the keyboard in the other field", async () => {
		const onSubmit = vi.fn();
		render(<Questionnaire questions={[{ ...SIZE, allowOther: true }]} onSubmit={onSubmit} />);
		await userEvent.click(screen.getByRole("radio", { name: "Other" }));
		await click("Submit");
		expect(screen.getByText("Write your answer in the text field.")).toBeInTheDocument();
		expect(onSubmit).not.toHaveBeenCalled();
		await userEvent.type(screen.getByRole("textbox", { name: "Other: How big?" }), "Huge{Enter}");
		expect(onSubmit).toHaveBeenCalledWith({ size: { type: "single", value: null, other: "Huge" } });
		expect(screen.getByText("Huge")).toBeInTheDocument();
	});

	it("keeps an option called other apart from the extra choice", async () => {
		const onSubmit = vi.fn();
		const question: QuestionnaireQuestion = {
			...SIZE,
			allowOther: true,
			otherLabel: "Something else",
			options: [{ value: "other", label: "Other team" }],
		};
		render(<Questionnaire questions={[question]} onSubmit={onSubmit} />);
		await userEvent.click(screen.getByRole("radio", { name: "Other team" }));
		expect(screen.getByRole("radio", { name: "Something else" })).not.toBeChecked();
		await click("Submit");
		expect(onSubmit).toHaveBeenCalledWith({ size: { type: "single", value: "other" } });
	});
});

describe("Questionnaire all together", () => {
	it("shows every question and focuses the first problem", async () => {
		const onSubmit = vi.fn();
		render(<Questionnaire mode="all" questions={[NOTES, SIZE]} onSubmit={onSubmit} submitLabel="Send" />);
		expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
		await click("Send");
		expect(screen.getByText("How big?")).toHaveFocus();
		await userEvent.click(screen.getByRole("radio", { name: "Small" }));
		await click("Send");
		expect(onSubmit).toHaveBeenCalledWith({ notes: { type: "skipped" }, size: { type: "single", value: "s" } });
	});

	it("limits a multiple choice, the other choice included", async () => {
		render(<Questionnaire mode="all" questions={[{ ...TOPICS, maxSelected: 2, allowOther: true }]} />);
		expect(screen.getByRole("group", { name: /Which topics/ })).toHaveAccessibleDescription("Choose up to 2.");
		await userEvent.click(screen.getByRole("checkbox", { name: "Alpha" }));
		await userEvent.click(screen.getByRole("checkbox", { name: "Other" }));
		expect(screen.getByRole("checkbox", { name: "Beta" })).toBeDisabled();
		expect(screen.getByRole("textbox")).toBeEnabled();
		await userEvent.click(screen.getByRole("checkbox", { name: "Alpha" }));
		expect(screen.getByRole("checkbox", { name: "Beta" })).toBeEnabled();
	});
});

describe("Questionnaire state", () => {
	it("starts from defaultAnswers", () => {
		render(<Questionnaire questions={[SIZE]} defaultAnswers={{ size: { type: "single", value: "l" } }} />);
		expect(screen.getByRole("radio", { name: "Large" })).toBeChecked();
	});

	it("can be controlled", async () => {
		const seen = vi.fn();
		/**
		 * Keeps the answers in a parent.
		 * @returns A controlled questionnaire.
		 */
		function Host() {
			const [answers, setAnswers] = useState<QuestionnaireAnswers>({});
			return (
				<Questionnaire
					questions={[SIZE]}
					answers={answers}
					onAnswersChange={(next) => {
						seen(next);
						setAnswers(next);
					}}
				/>
			);
		}
		render(<Host />);
		await userEvent.click(screen.getByRole("radio", { name: "Small" }));
		expect(seen).toHaveBeenCalledWith({ size: { type: "single", value: "s" } });
		expect(screen.getByRole("radio", { name: "Small" })).toBeChecked();
	});

	it("does not change controlled answers by itself", async () => {
		render(<Questionnaire questions={[SIZE]} answers={{}} />);
		await userEvent.click(screen.getByRole("radio", { name: "Small" }));
		expect(screen.getByRole("radio", { name: "Small" })).not.toBeChecked();
	});

	it("shows an old conversation as a summary without controls", () => {
		render(<Questionnaire submitted questions={ALL} answers={{ size: { type: "single", value: "gone" } }} />);
		expect(screen.queryByRole("button")).toBeNull();
		expect(screen.getByText("gone")).toBeInTheDocument();
		expect(document.body).toHaveFocus();
	});

	it("locks while sending and stays open when sending fails", async () => {
		let fail = () => {};
		const onSubmit = vi.fn(
			() =>
				new Promise<void>((_resolve, reject) => {
					fail = () => reject(new Error("offline"));
				}),
		);
		render(<Questionnaire questions={[NOTES]} onSubmit={onSubmit} errorMessage="Offline" />);
		await click("Submit");
		expect(screen.getByRole("textbox")).toBeDisabled();
		await click("Sending…");
		expect(onSubmit).toHaveBeenCalledTimes(1);
		await act(async () => fail());
		expect(screen.getByText("Offline")).toHaveAttribute("role", "alert");
		await click("Submit");
		expect(onSubmit).toHaveBeenCalledTimes(2);
	});

	it("submits once while a controlled submitted is still false", async () => {
		const onSubmit = vi.fn();
		const { rerender } = render(<Questionnaire questions={[NOTES]} submitted={false} onSubmit={onSubmit} />);
		await click("Submit");
		await click("Submit");
		expect(onSubmit).toHaveBeenCalledTimes(1);
		// The parent finishes it, then opens it again.
		rerender(<Questionnaire questions={[NOTES]} submitted onSubmit={onSubmit} />);
		rerender(<Questionnaire questions={[NOTES]} submitted={false} onSubmit={onSubmit} />);
		await click("Submit");
		expect(onSubmit).toHaveBeenCalledTimes(2);
	});

	it("starts over for a new request and ignores the answer to the old one", async () => {
		let resolve = () => {};
		const onSubmit = () => new Promise<void>((yes) => (resolve = yes));
		const { rerender } = render(<Questionnaire requestId="a" questions={[NOTES]} onSubmit={onSubmit} />);
		await userEvent.type(screen.getByRole("textbox"), "Old");
		await click("Submit");
		rerender(<Questionnaire requestId="b" questions={[NOTES]} onSubmit={onSubmit} />);
		await act(async () => resolve());
		expect(screen.getByRole("textbox")).toHaveValue("");
		expect(screen.getByRole("textbox")).toBeEnabled();
	});

	it("waits for a promise that is not a native one", async () => {
		let fail = () => {};
		const thenable: PromiseLike<void> = {
			then: (yes, no) =>
				new Promise<void>((_resolve, reject) => {
					fail = () => reject(new Error("offline"));
				}).then(yes, no),
		};
		render(<Questionnaire questions={[NOTES]} onSubmit={() => thenable} />);
		await click("Submit");
		expect(screen.getByRole("button", { name: "Sending…" })).toBeInTheDocument();
		await act(async () => fail());
		expect(screen.getByText(/could not be sent/)).toBeInTheDocument();
	});

	it("leaves focus alone when the user moved on while it was sent", async () => {
		let resolve = () => {};
		render(
			<>
				<Questionnaire questions={[SIZE]} defaultAnswers={{ size: { type: "single", value: "s" } }} onSubmit={() => new Promise<void>((yes) => (resolve = yes))} />
				<textarea aria-label="Message" />
			</>,
		);
		await click("Submit");
		await userEvent.click(screen.getByRole("textbox", { name: "Message" }));
		await act(async () => resolve());
		expect(screen.getByLabelText("Your answers")).toBeInTheDocument();
		expect(screen.getByRole("textbox", { name: "Message" })).toHaveFocus();
	});

	it.each(["__proto__", "constructor"])("takes %s as a question id", async (id) => {
		const onSubmit = vi.fn();
		render(<Questionnaire questions={[{ ...NOTES, id, required: true }]} onSubmit={onSubmit} />);
		expect(screen.getByRole("textbox")).not.toHaveAttribute("aria-invalid");
		await click("Submit");
		expect(screen.getByText("Write an answer to continue.")).toBeInTheDocument();
		await userEvent.type(screen.getByRole("textbox"), "Hi");
		await click("Submit");
		expect(Object.entries(onSubmit.mock.calls[0]?.[0] ?? {})).toEqual([[id, { type: "text", value: "Hi" }]]);
	});

	it("can be translated", async () => {
		const labels = {
			progress: (step: number, total: number) => `${step} de ${total}`,
			optional: "(opcional)",
			next: "Siguiente",
			back: "Atrás",
			skip: "Omitir",
			missingChoice: "Elige una opción.",
			limit: (max: number) => `Hasta ${max}.`,
			other: "Otra",
			summary: "Tus respuestas",
			skipped: "Omitida",
		};
		const topics = { ...TOPICS, maxSelected: 2, allowOther: true };
		render(<Questionnaire questions={[SIZE, topics]} labels={labels} submitLabel="Enviar" />);
		expect(screen.getByText("1 de 2")).toBeInTheDocument();
		await click("Siguiente");
		expect(screen.getByText("Elige una opción.")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("radio", { name: "Small" }));
		await click("Siguiente");
		expect(screen.getByRole("button", { name: "Atrás" })).toBeInTheDocument();
		expect(screen.getByText("(opcional)")).toBeInTheDocument();
		expect(screen.getByText("Hasta 2.")).toBeInTheDocument();
		expect(screen.getByRole("checkbox", { name: "Otra" })).toBeInTheDocument();
		await click("Omitir");
		expect(within(screen.getByLabelText("Tus respuestas")).getByText("Omitida")).toBeInTheDocument();
	});

	it("disables every control", () => {
		render(<Questionnaire disabled questions={[NOTES]} />);
		expect(screen.getByRole("textbox")).toBeDisabled();
		for (const control of screen.getAllByRole("button")) expect(control).toBeDisabled();
	});

	it("does not submit a form around it", async () => {
		const outer = vi.fn();
		render(
			<div onSubmit={outer}>
				<Questionnaire questions={[NOTES]} />
			</div>,
		);
		await click("Submit");
		expect(outer).not.toHaveBeenCalled();
	});

	it("keeps working when the list of questions gets shorter", async () => {
		const { rerender, container } = render(<Questionnaire questions={[NOTES, TOPICS]} />);
		await click("Next");
		rerender(<Questionnaire questions={[NOTES]} />);
		expect(screen.getByRole("textbox")).toBeInTheDocument();
		rerender(<Questionnaire questions={[]} />);
		expect(container).toBeEmptyDOMElement();
	});

	it("forwards ref and className", () => {
		const ref = createRef<HTMLElement>();
		render(<Questionnaire ref={ref} className="mine" questions={[NOTES]} />);
		expect(ref.current).toHaveClass("mine");
	});
});

describe("parseQuestionnaire", () => {
	it("reads a JSON string and an object with questions", () => {
		const questions = [{ id: "a", type: "text", label: "Why?" }];
		const expected = [{ id: "a", type: "text", label: "Why?", required: false }];
		expect(parseQuestionnaire(JSON.stringify(questions))).toEqual(expected);
		expect(parseQuestionnaire({ questions })).toEqual(expected);
	});

	it("fills in ids and types and accepts strings as options", () => {
		expect(parseQuestionnaire([{ label: "Size?", options: ["S", "M", "S", ""] }, { label: "Why?", type: "single" }])).toEqual([
			{
				id: "question-1",
				type: "single",
				label: "Size?",
				required: false,
				allowOther: false,
				options: [
					{ value: "S", label: "S" },
					{ value: "M", label: "M" },
				],
			},
			{ id: "question-2", type: "text", label: "Why?", required: false },
		]);
	});

	it("reads numbers as text", () => {
		expect(parseQuestionnaire([{ label: "Rate", options: [1, 2, { value: 3, label: "Three" }] }])).toMatchObject([
			{
				options: [
					{ value: "1", label: "1" },
					{ value: "2", label: "2" },
					{ value: "3", label: "Three" },
				],
			},
		]);
	});

	it("keeps a question without an id when its number is taken", () => {
		const ids = parseQuestionnaire([{ label: "A" }, { label: "B" }, { label: "C", id: "question-1" }]).map(({ id }) => id);
		expect(ids).toHaveLength(3);
		expect(new Set(ids).size).toBe(3);
		expect(ids[2]).toBe("question-1");
	});

	it.each([
		["multi", "multiple"],
		["multi-select", "multiple"],
		["checkbox", "multiple"],
		["radio", "single"],
	])("reads the type %s as %s", (type, expected) => {
		expect(parseQuestionnaire([{ label: "A", type, options: ["x", "y"] }])).toMatchObject([{ type: expected }]);
	});

	it("caps the questions and options", () => {
		const options = Array.from({ length: 500 }, (_, index) => `o${index}`);
		const parsed = parseQuestionnaire(Array.from({ length: 500 }, () => ({ label: "A", options })));
		expect(parsed).toHaveLength(50);
		expect(parsed[0]).toHaveProperty("options.length", 100);
	});

	it("drops what it can't use", () => {
		expect(parseQuestionnaire("{ not json")).toEqual([]);
		expect(parseQuestionnaire(null)).toEqual([]);
		expect(parseQuestionnaire([null, 3, {}, { label: "A", id: "x" }, { label: "B", id: "x" }])).toEqual([
			{ id: "x", type: "text", label: "A", required: false },
		]);
	});
});
