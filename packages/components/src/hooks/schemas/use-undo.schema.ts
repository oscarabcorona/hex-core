import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const useUndoSchema: ComponentSchemaDefinition = {
	name: "use-undo",
	displayName: "useUndo",
	description:
		"A record of changes in which each undo takes back only its own step, also when it is not the newest. A step is refused with a reason to show when the same thing was changed again since, or when your own check says that something hangs on it. With redo, a limit and clear. Made for the Undo button of a toast: a double press does not undo twice.",
	category: "hook",
	subcategory: "state",
	props: [
		{
			name: "limit",
			type: "number",
			required: false,
			default: 50,
			description: "How many steps to keep. The oldest go first",
		},
		{
			name: "check",
			type: "function",
			required: false,
			description:
				"Called before a step is taken. Return a reason to refuse it, or nothing to allow it: (step: UndoStep, direction: \"undo\" | \"redo\") => string | null | undefined",
		},
		{
			name: "messages",
			type: "object",
			required: false,
			description:
				"Replacement texts for the refusals, for translation: { changed, repeated, gone, empty }",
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
			title: "Undo in a toast",
			description: "Each toast undoes its own change, or says why it cannot",
			code: `import { Button, Toaster, toast, useUndo } from "@hex-core/components";
import * as React from "react";

export function Folders() {
  const [folders, setFolders] = React.useState(["Plans", "Notes", "Photos"]);
  const history = useUndo();

  const remove = (name: string, index: number) => {
    const id = history.run({
      label: \`Remove \${name}\`,
      keys: [name],
      redo: () => setFolders((now) => now.filter((other) => other !== name)),
      undo: () => setFolders((now) => [...now.slice(0, index), name, ...now.slice(index)]),
    });
    toast(\`\${name} removed\`, {
      action: {
        label: "Undo",
        onClick: () => {
          const result = history.undo(id);
          if (!result.ok) toast.error(result.message);
        },
      },
    });
  };

  return (
    <>
      <Toaster />
      {folders.map((name, index) => (
        <Button key={name} variant="outline" onClick={() => remove(name, index)}>
          Remove {name}
        </Button>
      ))}
    </>
  );
}`,
			composition: ["hook", "undo", "toast", "list"],
		},
		{
			title: "Refuse a step that something hangs on",
			description: "The check reads the newest state, and its text goes to the user",
			code: `const history = useUndo<{ folderId: string }>({
  check: (step, direction) => {
    const inside = files.filter((file) => file.folderId === step.data?.folderId).length;
    return direction === "undo" && inside > 0 ? \`\${inside} files are in this folder\` : null;
  },
});`,
			composition: ["hook", "undo", "validation"],
		},
	],
	ai: {
		whenToUse:
			"Use when the user can take back changes from more than one place: an Undo button in each toast, a list of recent changes, or undo and redo buttons. It keeps an old Undo button from wiping newer work.",
		whenNotToUse:
			"Don't use for typing in a text field, which has the browser's own undo. Don't use in place of a confirmation for what cannot be taken back, such as a sent message (use AlertDialog).",
		commonMistakes: [
			"Putting back a copy of the whole state in undo: that also wipes every newer change. Take back only what this step changed, with setState((now) => ...)",
			"Leaving out keys, or one that is too narrow: the hook then cannot see that two changes are in each other's way. When a change removes an item, name the item and what was edited in it",
			"Ignoring the result of undo(id): when ok is false, show its message, or the button seems broken",
			"Calling undo() without an id from a toast: that takes back the newest change and not the one of the toast",
			"Calling run or record inside an undo or redo function: a step must not record itself",
			"Not calling touch(keys) when a server or another tab changes the same thing, or clear() when everything is replaced",
		],
		relatedComponents: ["sonner", "popconfirm", "alert-dialog"],
		accessibilityNotes:
			"No DOM output. A toast goes away, so also offer undo in a place that stays, such as a button bound to canUndo. Show a refusal as text; sonner announces its toasts to screen readers.",
		tokenBudget: 1100,
	},
	tags: ["hook", "undo", "redo", "history", "toast", "useUndo"],
};
