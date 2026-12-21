import type { ComponentSchemaInput } from "@hex-core/registry";

export const approvalCardSchema: ComponentSchemaInput = {
	name: "approval-card",
	displayName: "ApprovalCard",
	description:
		"One decision an agent needs from a person: what is asked, the facts to decide on (cost cap, deadline), then approve or ask for a change with a note.",
	category: "ai",
	subcategory: "agent",
	props: [
		{ name: "title", type: "ReactNode", required: true, description: "What is asked, written as a decision." },
		{ name: "description", type: "ReactNode", required: false, description: "What happens after a yes, in one or two sentences." },
		{ name: "meta", type: "ReactNode", required: false, description: "Who asks and when." },
		{ name: "details", type: "object", required: false, description: "ReadonlyArray<{ label: string; value: ReactNode }>. Facts to decide on, e.g. { label: 'Cost cap', value: '$5.00' }. Labels must be unique." },
		{ name: "children", type: "ReactNode", required: false, description: "Longer material: a Plan, a diff, a preview." },
		{ name: "status", type: "enum", required: false, default: "pending", enumValues: ["pending", "approved", "changes-requested"], description: "Where the request stands (controlled). The card never marks itself approved." },
		{ name: "onApprove", type: "function", required: false, description: "() => void. Called on approve." },
		{ name: "onRequestChange", type: "function", required: false, description: "(note: string) => void. Called with the person's trimmed, non-empty note. Omit to offer approve only." },
		{ name: "busy", type: "boolean", required: false, default: false, description: "Disables the buttons while the answer is being saved." },
		{ name: "density", type: "enum", required: false, default: "default", enumValues: ["default", "compact"], description: "'compact' for lists and menus." },
		{ name: "labels", type: "object", required: false, description: "Partial text overrides: approve, requestChange, note, send, back, pending, approved, changesRequested." },
	],
	variants: [
		{
			name: "density",
			description: "How much room the card takes.",
			default: "default",
			values: [
				{ value: "default", description: "Full card with a two-column fact panel.", useWhen: "The decision is the page's subject." },
				{ value: "compact", description: "Small text, one fact per line, no shadow.", useWhen: "Several requests in a list, or inside app-notification-menu." },
			],
		},
	],
	slots: [{ name: "children", description: "Material to review before deciding.", required: false, acceptedTypes: ["ReactNode"] }],
	tokensUsed: ["card", "card-foreground", "foreground", "muted", "muted-foreground", "border", "primary", "secondary"],
	examples: [
		{
			title: "Approve a scope with a cost cap",
			description: "The status comes from your data, after the answer is saved.",
			code: `import { ApprovalCard } from "@hex-core/components";

<ApprovalCard
  title="Approve the scope of the new website"
  description="Work starts right after you approve. Nothing is published."
  meta="Asked 5 min ago"
  details={[
    { label: "Cost cap", value: "$5.00" },
    { label: "Ready by", value: "Today, 18:00" },
  ]}
  status="pending"
  onApprove={() => undefined}
  onRequestChange={() => undefined}
/>`,
			composition: ["agent", "approval", "human-in-the-loop"],
		},
	],
	ai: {
		whenToUse:
			"Use at every point where an agent must wait for a person: approving a scope, a spend, a delivery or a risky action. State the cost and the effect of a yes on the card.",
		whenNotToUse:
			"Don't use to list the steps of a plan (use plan, inside children when both are needed), to confirm an action the person just started (use alert-dialog), or for news that needs no answer (use app-notification-menu).",
		commonMistakes: [
			"Setting status to approved on click before the server saved it — pass busy, then set status from the saved answer.",
			"A title that names a thing instead of a decision — 'Approve the scope', not 'Scope'.",
			"Leaving out the cost or what cannot be undone — put them in details.",
			"Letting an agent call onApprove — it exists for a person's click.",
		],
		relatedComponents: ["plan", "app-notification-menu", "alert-dialog", "usage-meter", "stepper"],
		accessibilityNotes:
			"The card is an <article> named by its title. 'Ask for a change' swaps the buttons for a labelled text field and moves focus to it; 'Back' returns focus to the button. The status is text in a badge, not color alone. After an answer the buttons are removed, so move focus or announce the result if the card stays on the page.",
	},
	tags: ["ai", "agent", "approval", "human-in-the-loop", "decision", "cost"],
};
