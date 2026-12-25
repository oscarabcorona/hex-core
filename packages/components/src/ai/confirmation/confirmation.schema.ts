import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const confirmationSchema: ComponentSchemaDefinition = {
	name: "confirmation",
	displayName: "Confirmation",
	description:
		"Asks the user to approve or reject one tool call, inline in the conversation, then stays as a record of the decision.",
	category: "ai",
	subcategory: "agent",
	props: [
		{
			name: "requestId",
			type: "string",
			required: false,
			description:
				"Id of the tool call. A new id starts a new request: the state, reason, checkbox and lock reset, and an answer still being sent for the old id is ignored. Pass it whenever one card shows several requests in turn.",
		},
		{ name: "title", type: "ReactNode", required: true, description: "The question, in the user's words: \"Send this email to Ana?\"." },
		{ name: "description", type: "ReactNode", required: false, description: "What happens if the user approves." },
		{ name: "toolName", type: "string", required: false, description: "Name of the tool that waits for approval." },
		{ name: "args", type: "object", required: false, description: "Arguments of the call, printed as JSON. Values JSON can't hold, such as big integers and undefined, are written out. For a friendlier preview use children." },
		{
			name: "risk",
			type: "enum",
			required: false,
			default: "medium",
			description: "How much harm the action can do. `high` adds the note in labels.highRisk (\"This can't be undone\") and makes the approve button destructive.",
			enumValues: ["low", "medium", "high"],
		},
		{
			name: "state",
			type: "enum",
			required: false,
			description: "Where the request stands. Pass it to control the card, or to show an old decision from history.",
			enumValues: ["pending", "approved", "rejected"],
		},
		{
			name: "defaultState",
			type: "enum",
			required: false,
			default: "pending",
			description: "First state when uncontrolled.",
			enumValues: ["pending", "approved", "rejected"],
		},
		{
			name: "onDecision",
			type: "function",
			required: false,
			description:
				"Called with the decision. Signature: ({ approved: boolean; reason?: string; remember?: boolean }) => void | PromiseLike<void>. Called once per request: the buttons lock while the promise is pending and stay locked after a success, also when a controlled state is still pending. If it throws or rejects, the card stays pending, shows errorMessage and can be answered again.",
		},
		{ name: "askReason", type: "boolean", required: false, default: false, description: "Ask for an optional reason after Reject. It arrives as `reason`." },
		{
			name: "rememberLabel",
			type: "string",
			required: false,
			description: "Text of a checkbox that lets the user approve later calls too. It arrives as `remember`. No checkbox without it.",
		},
		{ name: "approveLabel", type: "string", required: false, default: "Approve", description: "Text of the approve button. Prefer the action: \"Send\", \"Refund $40\"." },
		{ name: "rejectLabel", type: "string", required: false, default: "Reject", description: "Text of the reject button." },
		{
			name: "errorMessage",
			type: "string",
			required: false,
			default: "Your answer could not be sent. Try again.",
			description: "Shown and announced when onDecision throws or rejects.",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description:
				"Replacement texts for translation: approved, rejected, back, sending, reason, reasonPlaceholder, highRisk (an empty string hides the notice), arguments(toolName), unreadableArguments",
		},
		{ name: "children", type: "ReactNode", required: false, description: "Preview of the action, such as the email to be sent." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes on the card." },
		{ name: "ref", type: "object", required: false, description: "Ref to the root div. Needs React 19." },
	],
	variants: [
		{
			name: "risk",
			description: "How much harm the action can do.",
			values: [
				{ value: "low", description: "Quiet border, default button.", useWhen: "the call only reads data, and you ask because it costs money or leaves the app" },
				{ value: "medium", description: "Stronger border, default button.", useWhen: "the call changes something the user can undo: an edit, a draft, a calendar event" },
				{ value: "high", description: "Red border, a warning and a destructive button.", useWhen: "the call can't be undone: deleting, paying, sending to other people" },
			],
			default: "medium",
		},
	],
	slots: [
		{ name: "children", description: "Preview of the action, between the question and the arguments.", required: false, acceptedTypes: ["ReactNode"] },
	],
	dependencies: {
		npm: ["@radix-ui/react-slot", "@radix-ui/react-checkbox", "@radix-ui/react-label", "class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["lib/utils", "primitives/button/button", "primitives/checkbox/checkbox", "primitives/label/label", "primitives/textarea/textarea"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["card", "card-foreground", "border", "muted", "muted-foreground", "foreground", "destructive", "ring"],
	examples: [
		{
			title: "Approve a refund",
			description: "A call that can't be undone, with its arguments and an optional reason on reject.",
			code: '<Confirmation\n  title="Refund $40.00 to Ana López?"\n  description="The money goes back to her card in 5 to 10 days."\n  toolName="createRefund"\n  args={{ order: "A-1042", amount: 40, currency: "USD" }}\n  risk="high"\n  approveLabel="Refund $40.00"\n  askReason\n/>',
			composition: ["agent", "approval", "destructive"],
		},
		{
			title: "Send the answer to the agent",
			description: "Return the promise so the buttons lock until the server has the decision.",
			code: '<Confirmation\n  requestId={call.id}\n  title={`Run ${call.name}?`}\n  toolName={call.name}\n  args={call.args}\n  onDecision={async ({ approved, reason }) => {\n    await respondToToolCall({ id: call.id, approved, reason });\n  }}\n/>',
			composition: ["agent", "approval", "async"],
		},
		{
			title: "Preview and stop asking",
			description: "Shows the email itself and lets the user approve later ones too.",
			code: '<Confirmation title="Send this email?" rememberLabel="Send emails to Ana without asking" approveLabel="Send">\n  <blockquote className="border-s-2 ps-3 text-muted-foreground">Hi Ana, your refund is on its way.</blockquote>\n</Confirmation>',
			composition: ["agent", "approval", "preview"],
		},
		{
			title: "Decision from history",
			description: "An answered request in an old conversation, without buttons.",
			code: '<Confirmation title="Delete 3 files?" toolName="deleteFiles" state="rejected" />',
			composition: ["agent", "approval", "history"],
		},
	],
	ai: {
		whenToUse:
			"When an agent wants to run a tool that changes data, spends money or reaches other people, and must wait for a yes. Render it in the message where the call happened, and send the decision back as the tool result.",
		whenNotToUse:
			"Use AlertDialog to confirm something the user started with a click, since it blocks the page. Use Plan to approve several steps before a run. Use ToolCall to show a call that needs no approval. Use Questionnaire when the agent needs information rather than permission.",
		commonMistakes: [
			"Running the tool before the decision arrives: this card only asks, so the server must hold the call until onDecision",
			"Trusting the decision from the browser without checking that the call is still pending and belongs to this user",
			"Writing the tool name as the title: \"createRefund?\" tells the user nothing. Say what happens and to whom",
			"Not returning the promise from onDecision: the card says Approved even if the request fails",
			"Reusing one card for the next call without requestId: the old decision, reason and checkbox carry over to a request the user has not read",
			"Catching the error inside onDecision: the card takes it as sent and stays locked. Let it throw or reject so the user can try again",
			"Marking every call as high risk: people stop reading the warning",
		],
		antiPatterns: [
			{
				mistake: "Using it to confirm a delete button the user just pressed",
				insteadUse: "alert-dialog",
				why: "The user is waiting for an answer in place. A modal dialog keeps focus there, and an inline card can scroll out of view.",
			},
			{
				mistake: "Stacking one confirmation per step of a long task",
				insteadUse: "plan",
				why: "People approve without reading after the third card. A plan asks once for the whole list.",
			},
			{
				mistake: "Showing a confirmation for a call that already ran",
				insteadUse: "tool-call",
				why: "It asks for a permission that changes nothing. ToolCall shows what ran and what it returned.",
			},
		],
		relatedComponents: ["tool-call", "plan", "task", "alert-dialog", "questionnaire", "message"],
		accessibilityNotes:
			"The card is a group named by its title and described by its description. It does not take focus when it appears, since the user may be typing: announce it through the message list's live region. Buttons stay focusable while the answer is being sent. After the decision focus moves to the word Approved or Rejected, unless the user has moved on to another part of the page, and a failure is announced as an alert. With askReason, focus moves to the reason field and Escape goes back. Risk is written as text, not only shown in red.",
	},
	tags: ["ai", "agent", "approval", "human-in-the-loop", "tool", "permission", "confirmation"],
};
