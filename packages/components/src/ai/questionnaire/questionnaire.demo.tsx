"use client";

import { Questionnaire, type QuestionnaireQuestion } from "@hex-core/components";

const QUESTIONS: QuestionnaireQuestion[] = [
	{
		id: "audience",
		type: "single",
		label: "Who will read the report?",
		description: "This sets the tone and how much detail it has.",
		required: true,
		allowOther: true,
		options: [
			{ value: "board", label: "The board", description: "One page, results first" },
			{ value: "team", label: "The product team", description: "Full numbers and next steps" },
		],
	},
	{
		id: "sections",
		type: "multiple",
		label: "What should it cover?",
		maxSelected: 2,
		options: [
			{ value: "revenue", label: "Revenue" },
			{ value: "churn", label: "Churn" },
			{ value: "roadmap", label: "Roadmap" },
		],
	},
	{ id: "notes", type: "text", label: "Anything else I should know?", placeholder: "Dates, sources, names to leave out" },
];

/**
 * Demo: the same questions one at a time, and as the summary that stays in the chat.
 * @returns An open form and a finished one.
 */
export function QuestionnaireDemo() {
	return (
		<div className="flex w-full max-w-lg flex-col gap-6">
			<Questionnaire title="Before I write the report" questions={QUESTIONS} defaultAnswers={{ audience: { type: "single", value: "board" } }} />
			<Questionnaire
				title="Your answers for the report"
				questions={QUESTIONS}
				submitted
				answers={{
					audience: { type: "single", value: "team" },
					sections: { type: "multiple", values: ["revenue", "churn"] },
					notes: { type: "skipped" },
				}}
			/>
		</div>
	);
}
