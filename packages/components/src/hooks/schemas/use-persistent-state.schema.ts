import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const usePersistentStateSchema: ComponentSchemaDefinition = {
	name: "use-persistent-state",
	displayName: "usePersistentState",
	description:
		"State kept in localStorage that says whether it is really saved. A refused write stays in memory and is tried again, stored data is checked before use, and changes from other tabs are taken over. Safe for server rendering and hydration.",
	category: "hook",
	subcategory: "state",
	props: [
		{
			name: "key",
			type: "string",
			required: true,
			description: "Storage key. Components that use the same key of the same storage share the value.",
		},
		{
			name: "initial",
			type: "object",
			required: true,
			description:
				"Any JSON value. Used while nothing is stored, on the server and during hydration. Read when the key is first used.",
		},
		{
			name: "options.parse",
			type: "function",
			required: true,
			description:
				"Checks what is read: (stored: unknown) => T. Return the value, or throw to refuse it. The parse method of a Zod schema fits. Read when the key is first used.",
		},
		{
			name: "options.storage",
			type: "function",
			required: false,
			default: "() => window.localStorage",
			description:
				"Returns the storage: () => Pick<Storage, \"getItem\" | \"setItem\">. It must return the same object each time. While the storage can't be reached, only components with the same function share the value.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["@hex-core/components"],
		internal: [],
		peer: ["react"],
	},
	tokensUsed: [],
	examples: [
		{
			title: "A draft that warns when it is not saved",
			description: "The status drives a NoticeBar, which stays for as long as the change is only in memory.",
			code: `import { NoticeBar, Textarea, usePersistentState } from "@hex-core/components";

// Or the \`parse\` method of a Zod schema.
function text(stored: unknown): string {
  if (typeof stored !== "string") throw new Error("Not a text");
  return stored;
}

function Draft() {
  const [draft, setDraft, status] = usePersistentState("draft", "", { parse: text });
  return (
    <>
      <NoticeBar open={status !== "saved"} tone="warning">
        Your changes are not saved. Keep this page open.
      </NoticeBar>
      <Textarea aria-label="Draft" value={draft} onChange={(event) => setDraft(event.target.value)} />
    </>
  );
}`,
			composition: ["hook", "storage", "draft", "notice-bar"],
		},
		{
			title: "Until the tab is closed",
			description: "Use sessionStorage, and derive the next value from the current one.",
			code: `const [step, setStep] = usePersistentState("step", 0, {
  parse: z.number().int().parse, // z from "zod"
  storage: () => window.sessionStorage,
});

<Button onClick={() => setStep((current) => current + 1)}>Next</Button>`,
			composition: ["hook", "storage", "session"],
		},
	],
	ai: {
		whenToUse:
			"Use for values that belong to one browser and should survive a reload: drafts, view settings, unfinished forms, small offline data. Show the status whenever losing the value would hurt.",
		whenNotToUse:
			"Don't use for passwords or tokens, since any script on the page can read them. Don't use for data that must reach a server or other devices, or for large data such as files (use IndexedDB).",
		commonMistakes: [
			"Ignoring the status: with \"failing\" or \"unavailable\" the value is lost when the page is closed, so tell the user",
			"Showing \"Saved\" for a server save: the status is only about this browser's storage",
			"A parse that returns its input unchecked: old or edited data then breaks the page. Validate, and throw when it does not fit",
			"Storing a Date, Map or class without a parse that rebuilds it: values pass through JSON. The setter throws when parse refuses the result",
			"Returning a new object from options.storage on each call, which starts a new store each time",
			"Writing options.storage inline in several components that share a key: while the storage is blocked they can't share the value, and a closed component loses it from view. Define the function once, outside the components",
		],
		relatedComponents: ["notice-bar"],
		accessibilityNotes:
			"No DOM output. Show the status in a NoticeBar, which announces it once, and not only by color or an icon.",
		tokenBudget: 900,
	},
	tags: ["hook", "storage", "localstorage", "persist", "draft", "offline", "autosave", "usePersistentState"],
};
