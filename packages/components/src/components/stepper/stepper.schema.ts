import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const stepperSchema: ComponentSchemaDefinition = {
	name: "stepper",
	displayName: "Stepper",
	description:
		"Linear progress indicator for multi-step flows (form wizards, onboarding, checkout). Pure semantic <ol>/<li> with aria-current='step' on the active step and per-step 'error' and 'attention' status overrides.",
	category: "component",
	subcategory: "navigation",
	props: [
		{
			name: "steps",
			type: "object",
			required: true,
			description:
				"Ordered list of { id, label, description?, disabled?, status? }. `status` overrides the index-derived value.",
		},
		{
			name: "current",
			type: "number",
			required: true,
			description: "Index of the current step (controlled).",
		},
		{
			name: "orientation",
			type: "string",
			required: false,
			default: "horizontal",
			description: "Layout direction: 'horizontal' | 'vertical' | 'responsive' (vertical on phones, horizontal from md up)",
		},
		{
			name: "size",
			type: "string",
			required: false,
			default: "default",
			description: "Indicator size: 'sm' | 'default' | 'lg'",
		},
		{
			name: "onStepClick",
			type: "function",
			required: false,
			description:
				"When provided, each step renders as a clickable <button>; otherwise steps are non-interactive <span>s. Signature: (index: number) => void",
		},
		{
			name: "statusLabels",
			type: "object",
			required: false,
			description: "Partial<{ complete; error; attention }>. Hidden words that say a step's status, for translation. Default: 'Completed', 'Error', 'Needs attention'.",
		},
		{
			name: "aria-label",
			type: "string",
			required: true,
			description:
				"Required accessible name for the ordered list (e.g. 'Onboarding steps', 'Checkout progress')",
		},
	],
	variants: [
		{
			name: "orientation",
			description: "Layout direction",
			values: [
				{ value: "horizontal", description: "Steps laid out left-to-right" },
				{ value: "vertical", description: "Steps stacked top-to-bottom" },
				{
					value: "responsive",
					description: "Vertical on phones, horizontal from the md breakpoint up",
					useWhen: "Four or more steps on a page that also opens on a phone",
				},
			],
			default: "horizontal",
		},
		{
			name: "size",
			description: "Indicator size",
			values: [
				{ value: "sm", description: "Compact indicator (1.75rem)" },
				{
					value: "default",
					description: "Default indicator (matches control-height-sm)",
				},
				{
					value: "lg",
					description: "Large indicator (matches control-height-md)",
				},
			],
			default: "default",
		},
	],
	slots: [],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"primary",
		"primary-foreground",
		"foreground",
		"muted-foreground",
		"input",
		"destructive",
		"destructive-foreground",
		"ring",
	],
	examples: [
		{
			title: "Form wizard",
			description:
				"Three-step horizontal stepper with the second step active",
			code: 'import { Stepper } from "@hex-core/components";\n\n<Stepper\n  aria-label="Onboarding"\n  current={1}\n  steps={[\n    { id: "account", label: "Account", description: "Email + password" },\n    { id: "profile", label: "Profile", description: "Name + photo" },\n    { id: "confirm", label: "Confirm" },\n  ]}\n/>',
		},
		{
			title: "With error state",
			description: "Mark a failed step explicitly with status='error'",
			code: 'import { Stepper } from "@/components/ui/stepper";\n\nexport function Example() {\n  return (\n    <Stepper\n      aria-label="Checkout"\n      current={2}\n      steps={[\n        { id: "cart", label: "Cart" },\n        { id: "shipping", label: "Shipping", status: "error" },\n        { id: "payment", label: "Payment" },\n      ]}\n    />\n  );\n}',
		},
		{
			title: "Job progress with a step that waits for a person",
			description: "Full-width tracker for long-running work; stacks on phones",
			code: 'import { Stepper } from "@/components/ui/stepper";\n\nexport function Example() {\n  return (\n    <Stepper\n      aria-label="Job progress"\n      orientation="responsive"\n      current={3}\n      steps={[\n        { id: "scope", label: "Scope", description: "Approved" },\n        { id: "build", label: "Build", description: "42 min" },\n        { id: "qa", label: "QA", description: "18 of 18" },\n        { id: "review", label: "Review", description: "Needs you", status: "attention" },\n        { id: "live", label: "Live" },\n      ]}\n    />\n  );\n}',
			composition: ["app", "job", "progress", "approval"],
		},
		{
			title: "Vertical, clickable",
			description: "Vertical orientation with onStepClick to jump back",
			code: 'import { Stepper } from "@/components/ui/stepper";\n\nexport function Example() {\n  return (\n    <Stepper\n      aria-label="Settings"\n      orientation="vertical"\n      current={1}\n      onStepClick={(i) => console.log(i)}\n      steps={[\n        { id: "profile", label: "Profile" },\n        { id: "security", label: "Security" },\n        { id: "billing", label: "Billing" },\n      ]}\n    />\n  );\n}',
		},
	],
	ai: {
		whenToUse:
			"Use to communicate progress through a multi-step flow with a known fixed sequence: form wizards, onboarding, checkout, ticket triage. Mark per-step error status when validation fails, and 'attention' when a step waits for a person. Also fits the stages of a long-running job.",
		whenNotToUse:
			"Don't use for free navigation across unrelated sections (use Tabs). Don't use for indeterminate progress (use Progress with no value). Don't use for >7 steps — collapse into a multi-screen wizard with a sub-stepper instead.",
		commonMistakes: [
			"Forgetting aria-label — the <ol> needs an accessible name to be understood as a step list",
			"Setting current to an out-of-range index — derives all steps as 'upcoming'",
			"Mixing index-derived status with manual status overrides without intent — once you set status on one step, set it on all of them or know the precedence rules",
			"Making the stepper interactive (onStepClick) but allowing forward jumps before validation — gate jumps in your handler",
			"Using orientation='horizontal' with four or more steps on a phone — labels do not wrap, so the row overflows; use 'responsive'",
			"Treating it as a tab control — Stepper communicates direction; users can't pick step 5 then go back to 2 to review without your wiring",
		],
		relatedComponents: ["progress", "tabs", "breadcrumb", "timeline"],
		accessibilityNotes:
			"Renders <ol> with the provided aria-label. The active step's interactive element gets aria-current='step'. Completed steps prefix the label with visually-hidden 'Completed:'; attention steps prefix with 'Needs attention:'; error steps prefix with 'Error:' and set aria-invalid='true' on the indicator. Connector lines are aria-hidden. When onStepClick is omitted, steps are plain <span>s — not fake buttons.",
		tokenBudget: 1370,
	},
	tags: ["stepper", "wizard", "progress", "navigation", "form", "job", "status"],
};
