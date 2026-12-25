"use client";

import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { safeUrl } from "../../lib/safe-url.js";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { Input } from "../../primitives/input/input.js";
import { Popover, PopoverContent, PopoverTrigger } from "../popover/popover.js";
import { Toolbar, ToolbarButton, ToolbarSeparator } from "../toolbar/toolbar.js";

type TiptapModule = typeof import("@tiptap/react");
type StarterKitModule = typeof import("@tiptap/starter-kit");
type Editor = InstanceType<TiptapModule["Editor"]>;

/** A document as structured JSON: the editor's own format, safe to store and to query. */
export interface RichTextJSON {
	/** Node type, e.g. `doc`, `paragraph` or `text`. */
	type?: string;
	/** Node settings, e.g. the level of a heading. */
	attrs?: Record<string, unknown>;
	/** Child nodes. */
	content?: RichTextJSON[];
	/** Formatting of a text node, e.g. bold or a link. */
	marks?: { type: string; attrs?: Record<string, unknown> }[];
	/** Text of a text node. */
	text?: string;
}

/** Other forms of the document, passed with every change. */
export interface RichTextDetails {
	/** The document as JSON. */
	json: RichTextJSON;
	/** The text without formatting. */
	text: string;
	/** Whether there is no text at all. The HTML of an empty document is `<p></p>`. */
	isEmpty: boolean;
}

/** A button of the toolbar. */
export type RichTextTool =
	| "bold"
	| "italic"
	| "strike"
	| "code"
	| "heading-1"
	| "heading-2"
	| "heading-3"
	| "bullet-list"
	| "ordered-list"
	| "blockquote"
	| "code-block"
	| "link"
	| "undo"
	| "redo";

/** Texts that the editor writes on its own. Replace them to translate it. */
export interface RichTextLabels {
	/** Names of the buttons. What a button shows as text, such as "H1", is put before its name. */
	tools: Partial<Record<Exclude<RichTextTool, "link">, string>>;
	/** Link button while the cursor is not on a link. */
	addLink: string;
	/** Link button while the cursor is on a link. */
	editLink: string;
	/** Name of the panel with the address. */
	link: string;
	/** Label of the address field. */
	linkAddress: string;
	/** Shown when the address can't be used. */
	invalidLink: string;
	/** Button that sets the link. */
	apply: string;
	/** Button that removes the link. */
	removeLink: string;
	/** Shown while the editor loads. */
	loading: string;
	/** Shown when the editor can't load. */
	failed: string;
}

/** Props of {@link RichText}. */
export interface RichTextProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "defaultValue" | "onChange"> {
	/** Ref to the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** The document as HTML or JSON. Pass together with `onValueChange` to control it. */
	value?: string | RichTextJSON;
	/** First document when uncontrolled, as HTML or JSON. */
	defaultValue?: string | RichTextJSON;
	/**
	 * Called after every edit with the HTML, and with the JSON and plain text.
	 * With `value`, return `false` to refuse the edit: it is taken back. An edit
	 * that is only ignored stays in the editor, since `value` may still be on its way.
	 * For the same reason a `value` equal to such an edit does nothing: to restore
	 * an older version, change `key` as well.
	 */
	onValueChange?: (html: string, details: RichTextDetails) => unknown;
	/**
	 * Form field name. The form gets the HTML, or an empty string when there is no
	 * text. A JSON document has no HTML until the editor has loaded: until then the
	 * form can't be submitted, and if loading fails the field is left out. Read a
	 * missing field as "not changed", never as "empty".
	 */
	name?: string;
	/** Hint shown while the document is empty. */
	placeholder?: string;
	/** Shows the document without a toolbar and without editing. It can still be focused and copied. */
	readOnly?: boolean;
	/** Turns the editor off and leaves it out of the form. */
	disabled?: boolean;
	/** Blocks the form until there is some text. */
	required?: boolean;
	/** Buttons to show, in order of the default toolbar. All of them by default. */
	tools?: readonly RichTextTool[];
	/** Accessible name of the toolbar. Defaults to "Formatting". */
	toolbarLabel?: string;
	/** Replacement texts for translation. */
	labels?: Partial<RichTextLabels>;
}

const DEFAULT_LABELS: RichTextLabels = {
	tools: {},
	addLink: "Add link",
	editLink: "Edit link",
	link: "Link",
	linkAddress: "Link address",
	invalidLink: "Enter a web address, a path or an email address.",
	apply: "Apply",
	removeLink: "Remove link",
	loading: "Loading editor…",
	failed:
		"The editor could not load. It needs the packages @tiptap/react, @tiptap/starter-kit and @tiptap/pm. Install them, or check your connection and reload the page.",
};

interface ToolSpec {
	tool: Exclude<RichTextTool, "link">;
	label: string;
	/** Text shown on the button instead of an icon. */
	text?: string;
	icon?: React.ReactNode;
	shortcut: string;
	isActive?: (editor: Editor) => boolean;
	canRun?: (editor: Editor) => boolean;
	run: (editor: Editor) => void;
}

const heading = (level: 1 | 2 | 3): ToolSpec => ({
	tool: `heading-${level}`,
	label: `Heading ${level}`,
	text: `H${level}`,
	shortcut: `Alt+${level}`,
	isActive: (editor) => editor.isActive("heading", { level }),
	run: (editor) => editor.commands.toggleHeading({ level }),
});

const GROUPS: readonly (readonly ToolSpec[])[] = [
	[
		{
			tool: "bold",
			label: "Bold",
			icon: <Icon path="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />,
			shortcut: "B",
			isActive: (editor) => editor.isActive("bold"),
			run: (editor) => editor.commands.toggleBold(),
		},
		{
			tool: "italic",
			label: "Italic",
			icon: <Icon path="M11 5h6M7 19h6M14 5l-4 14" />,
			shortcut: "I",
			isActive: (editor) => editor.isActive("italic"),
			run: (editor) => editor.commands.toggleItalic(),
		},
		{
			tool: "strike",
			label: "Strikethrough",
			icon: <Icon path="M4 12h16M16 7.5C15.5 6 14 5 12 5 9.5 5 8 6.3 8 8c0 1.5 1 2.5 3 3M8 16.5c.5 1.5 2 2.5 4 2.5 2.5 0 4-1.3 4-3 0-.8-.3-1.5-.8-2" />,
			shortcut: "Shift+S",
			isActive: (editor) => editor.isActive("strike"),
			run: (editor) => editor.commands.toggleStrike(),
		},
		{
			tool: "code",
			label: "Inline code",
			icon: <Icon path="M9 8l-4 4 4 4M15 8l4 4-4 4" />,
			shortcut: "E",
			isActive: (editor) => editor.isActive("code"),
			run: (editor) => editor.commands.toggleCode(),
		},
	],
	[heading(1), heading(2), heading(3)],
	[
		{
			tool: "bullet-list",
			label: "Bulleted list",
			icon: <Icon path="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
			shortcut: "Shift+8",
			isActive: (editor) => editor.isActive("bulletList"),
			run: (editor) => editor.commands.toggleBulletList(),
		},
		{
			tool: "ordered-list",
			label: "Numbered list",
			icon: <Icon path="M10 6h10M10 12h10M10 18h10M4 4.5L5.5 4v4M4 14.5c0-1 2.5-1 2.5.3 0 1-2.5 1.7-2.5 3.2h2.5" />,
			shortcut: "Shift+7",
			isActive: (editor) => editor.isActive("orderedList"),
			run: (editor) => editor.commands.toggleOrderedList(),
		},
		{
			tool: "blockquote",
			label: "Quote",
			icon: <Icon path="M5 5v14M10 8h9M10 12h9M10 16h6" />,
			shortcut: "Shift+B",
			isActive: (editor) => editor.isActive("blockquote"),
			run: (editor) => editor.commands.toggleBlockquote(),
		},
		{
			tool: "code-block",
			label: "Code block",
			icon: <Icon path="M4 5h16v14H4zM10 10l-2 2 2 2M14 10l2 2-2 2" />,
			shortcut: "Alt+C",
			isActive: (editor) => editor.isActive("codeBlock"),
			run: (editor) => editor.commands.toggleCodeBlock(),
		},
	],
	[
		{
			tool: "undo",
			label: "Undo",
			icon: <Icon path="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3" />,
			shortcut: "Z",
			canRun: (editor) => editor.can().undo(),
			run: (editor) => editor.commands.undo(),
		},
		{
			tool: "redo",
			label: "Redo",
			icon: <Icon path="M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h3" />,
			shortcut: "Shift+Z",
			canRun: (editor) => editor.can().redo(),
			run: (editor) => editor.commands.redo(),
		},
	],
];

/** What the interface needs to know about the editor. */
interface Snapshot {
	doc: Editor["state"]["doc"];
	active: readonly string[];
	blocked: readonly string[];
	link: string | null;
	html: string;
	isEmpty: boolean;
	showPlaceholder: boolean;
}

/**
 * Reads from the editor what the toolbar, the hint and the form need.
 * @returns The state after the last transaction.
 */
function takeSnapshot(editor: Editor, previous: Snapshot | null): Snapshot {
	const specs = GROUPS.flat();
	const href: unknown = editor.getAttributes("link").href;
	const { doc } = editor.state;
	return {
		doc,
		active: specs.filter((spec) => spec.isActive?.(editor)).map((spec) => spec.tool),
		blocked: specs.filter((spec) => spec.canRun?.(editor) === false).map((spec) => spec.tool),
		link: editor.isActive("link") && typeof href === "string" ? href : null,
		// Moving the cursor keeps the document, and writing it out is the slow part.
		html: previous?.doc === doc ? previous.html : editor.getHTML(),
		isEmpty: editor.isEmpty,
		// An empty list or heading counts as empty too, but the hint would sit on top of its bullet.
		showPlaceholder: editor.isEmpty && doc.childCount === 1 && doc.firstChild?.type.name === "paragraph",
	};
}

/**
 * Turns what a person types into a link address: adds `https://` to a bare
 * domain and `mailto:` to an email address. Returns undefined when it is empty
 * or uses a scheme that `safeUrl` refuses.
 * @returns A safe address, or undefined.
 */
function toLinkUrl(input: string): string | undefined {
	const text = input.trim();
	if (/^[^\s@/:]+@[^\s@/:.]+(\.[^\s@/:.]+)+$/.test(text)) return `mailto:${text}`;
	// No dot inside the repeated part: a pasted "!.!.!.…" would take exponential time.
	if (/^[^\s@/:?#.]+(\.[^\s@/:?#.]+)+(:\d+)?([/?#]\S*)?$/.test(text)) return `https://${text}`;
	return /\s/.test(text) ? undefined : safeUrl(text);
}

/**
 * The document in one comparable form, whatever shape it came in.
 * @returns The HTML as it is, or the JSON as text.
 */
const toKey = (value: string | RichTextJSON) => (typeof value === "string" ? value : JSON.stringify(value));

/** How many sent changes to remember while waiting for the parent to pass them back. */
const MAX_PENDING = 100;

const CONTENT_CLASSES = [
	// Under 16px, iOS zooms in when the editor gets focus.
	"min-h-32 w-full text-base md:text-sm whitespace-pre-wrap break-words px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)] leading-relaxed outline-none md:leading-relaxed",
	"[&>:first-child]:mt-0 [&>:last-child]:mb-0 [&_p]:my-2",
	"[&_h1]:mb-2 [&_h1]:mt-4 [&_h1]:text-2xl [&_h1]:font-semibold [&_h1]:leading-tight",
	"[&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:leading-tight",
	"[&_h3]:mb-1 [&_h3]:mt-3 [&_h3]:text-base [&_h3]:font-semibold",
	"[&_ul]:my-2 [&_ul]:list-disc [&_ul]:ps-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:ps-6 [&_li_p]:my-0.5",
	"[&_blockquote]:my-2 [&_blockquote]:border-s-2 [&_blockquote]:border-foreground/20 [&_blockquote]:ps-3 [&_blockquote]:text-muted-foreground",
	"[&_code]:rounded-sm [&_code]:bg-foreground/[0.07] [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em]",
	"[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-foreground/[0.07] [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0",
	"[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_hr]:my-4 [&_hr]:border-border",
].join(" ");

/**
 * A rich text editor with a toolbar: bold, italic, strike, code, headings,
 * lists, quotes, code blocks, links, undo and redo. Gives HTML and JSON.
 *
 * Needs the optional packages `@tiptap/react`, `@tiptap/starter-kit` and
 * `@tiptap/pm`. They load in the browser on first render, and a message takes
 * the editor's place when they are missing.
 *
 * The HTML comes from the user's browser. Sanitize it on the server before you
 * show it to anyone else.
 * @example
 * <RichText
 *   aria-label="Description"
 *   placeholder="Describe the project"
 *   defaultValue="<p>Hello <strong>there</strong></p>"
 *   onValueChange={(html, { json }) => save(html, json)}
 * />
 * @returns The toolbar and the editor, or a placeholder of the same size while it loads.
 */
function RichText({
	value,
	defaultValue = "",
	onValueChange,
	name,
	placeholder,
	readOnly = false,
	disabled = false,
	required = false,
	tools,
	toolbarLabel = "Formatting",
	labels: labelsProp,
	className,
	ref,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledby,
	"aria-describedby": ariaDescribedby,
	"aria-invalid": ariaInvalid,
	...props
}: RichTextProps) {
	const labels = { ...DEFAULT_LABELS, ...labelsProp };
	const [library, setLibrary] = React.useState<[TiptapModule, StarterKitModule] | "failed" | null>(null);
	const [editor, setEditor] = React.useState<Editor | null>(null);
	const [snapshot, setSnapshot] = React.useState<Snapshot | null>(null);
	const [initialContent] = React.useState(value ?? defaultValue);
	const hostRef = React.useRef<HTMLDivElement>(null);
	const inputRef = React.useRef<HTMLInputElement>(null);
	const controlled = value !== undefined;
	const parentRef = React.useRef({ controlled, onValueChange });
	/** Changes sent to the parent that it hasn't passed back yet, as comparable keys. */
	const pendingRef = React.useRef<string[][]>([]);
	const editable = !readOnly && !disabled;

	const attributes: Record<string, string> = { role: "textbox", "aria-multiline": "true", class: CONTENT_CLASSES };
	if (ariaLabel !== undefined) attributes["aria-label"] = ariaLabel;
	if (ariaLabelledby !== undefined) attributes["aria-labelledby"] = ariaLabelledby;
	if (ariaDescribedby !== undefined) attributes["aria-describedby"] = ariaDescribedby;
	if (ariaInvalid !== undefined) attributes["aria-invalid"] = String(ariaInvalid);
	if (placeholder !== undefined) attributes["aria-placeholder"] = placeholder;
	if (required) attributes["aria-required"] = "true";
	if (disabled) attributes["aria-disabled"] = "true";
	else if (readOnly) {
		attributes["aria-readonly"] = "true";
		// Not editable means not focusable, so a keyboard couldn't scroll or copy it.
		attributes.tabindex = "0";
	}
	const attributesKey = JSON.stringify(attributes);
	/** Everything the editor is created with. Later changes are applied by the effects below. */
	const setupRef = React.useRef({ content: initialContent, editable, attributes });

	React.useEffect(() => {
		parentRef.current = { controlled, onValueChange };
		setupRef.current = { content: value ?? setupRef.current.content, editable, attributes };
	});

	React.useEffect(() => {
		let cancelled = false;
		Promise.all([import("@tiptap/react"), import("@tiptap/starter-kit")]).then(
			(modules) => {
				if (!cancelled) setLibrary(modules);
			},
			() => {
				if (!cancelled) setLibrary("failed");
			},
		);
		return () => {
			cancelled = true;
		};
	}, []);

	React.useEffect(() => {
		const host = hostRef.current;
		if (library === null || library === "failed" || !host) return;
		const [{ Editor: TiptapEditor }, { StarterKit }] = library;
		const setup = setupRef.current;
		const created = new TiptapEditor({
			element: host,
			extensions: [
				StarterKit.configure({
					heading: { levels: [1, 2, 3] },
					// It appends an empty paragraph, which would change the value without an edit.
					trailingNode: false,
					link: {
						openOnClick: false,
						defaultProtocol: "https",
						HTMLAttributes: { target: null, rel: "noopener noreferrer nofollow" },
						isAllowedUri: (url) => safeUrl(url) !== undefined,
					},
				}),
			],
			content: setup.content,
			editable: setup.editable,
			editorProps: { attributes: setup.attributes },
		});
		setEditor(created);
		setSnapshot(takeSnapshot(created, null));
		created.on("transaction", () => setSnapshot((previous) => takeSnapshot(created, previous)));
		created.on("update", ({ transaction }) => {
			const html = created.getHTML();
			const json: RichTextJSON = created.getJSON();
			const before = { setup: setupRef.current, pending: pendingRef.current };
			// Kept for when the editor is created again, as strict mode does.
			setupRef.current = { ...setupRef.current, content: json };
			pendingRef.current = [...pendingRef.current, [html, toKey(json)]].slice(-MAX_PENDING);
			const parent = parentRef.current;
			const answer = parent.onValueChange?.(html, { json, text: created.getText(), isEmpty: created.isEmpty });
			if (answer !== false || !parent.controlled) return;
			// Forgotten too: if the parent sends this document later, it is news.
			setupRef.current = before.setup;
			pendingRef.current = before.pending;
			const previous: RichTextJSON = transaction.before.toJSON();
			replaceContent(created, previous);
		});
		return () => {
			created.destroy();
			setEditor(null);
		};
	}, [library]);

	React.useEffect(() => {
		editor?.setEditable(editable, false);
	}, [editor, editable]);

	React.useEffect(() => {
		editor?.setOptions({ editorProps: { attributes: setupRef.current.attributes } });
	}, [editor, attributesKey]);

	// Follow `value`, but only when the parent really changed it. Writing back what
	// the user just typed, or typed a moment ago, would move the cursor.
	const valueKey = value === undefined ? null : toKey(value);
	React.useEffect(() => {
		if (!editor || valueKey === null) return;
		const echo = pendingRef.current.findIndex((keys) => keys.includes(valueKey));
		if (echo >= 0) {
			pendingRef.current = pendingRef.current.slice(echo + 1);
			return;
		}
		pendingRef.current = [];
		if (valueKey === editor.getHTML() || valueKey === toKey(editor.getJSON())) return;
		replaceContent(editor, setupRef.current.content);
	}, [editor, valueKey]);

	// Reset with the form, as native fields do.
	useFormReset(hostRef, () => {
		if (!editor || controlled) return;
		replaceContent(editor, initialContent);
		setupRef.current = { ...setupRef.current, content: initialContent };
	});

	const failed = library === "failed";
	const ready = editor !== null && snapshot !== null;
	const shows = (tool: RichTextTool) => tools === undefined || tools.includes(tool);
	// Before the editor is ready the form still sends the document it was given. JSON has no HTML yet.
	const source = value ?? initialContent;
	const formValue = ready ? (snapshot.isEmpty ? "" : snapshot.html) : typeof source === "string" ? source : undefined;
	const missing = formValue === undefined;
	// Submitting now would lose the document, so the browser holds the form back.
	const holdBack = missing && (!failed || (required && !readOnly));
	const problem = holdBack ? (failed ? labels.failed : labels.loading) : "";
	React.useEffect(() => {
		inputRef.current?.setCustomValidity(problem);
	}, [problem, name, required]);
	const groups = GROUPS.map((group) => group.filter((spec) => shows(spec.tool))).filter((group) => group.length > 0);
	const history = groups.filter((group) => group.some((spec) => spec.canRun !== undefined));
	const formatting = groups.filter((group) => !history.includes(group));
	const tool = (spec: ToolSpec) =>
		ready ? <ToolButton key={spec.tool} spec={spec} name={labels.tools[spec.tool] ?? spec.label} editor={editor} snapshot={snapshot} disabled={disabled} /> : null;
	const sections: React.ReactNode[] = ready
		? [
				...formatting.map((group) => group.map(tool)),
				...(shows("link") ? [<LinkTool key="link" labels={labels} editor={editor} href={snapshot.link} disabled={disabled} />] : []),
				...history.map((group) => group.map(tool)),
			]
		: [];

	return (
		<div
			ref={ref}
			data-state={ready ? "ready" : failed ? "failed" : "loading"}
			data-invalid={ariaInvalid === true || ariaInvalid === "true" ? "" : undefined}
			className={cn(
				"relative w-full rounded-md border border-input bg-background text-sm text-foreground shadow-xs",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"has-[[role=textbox]:focus-visible]:border-ring/50 has-[[role=textbox]:focus-visible]:ring-2 has-[[role=textbox]:focus-visible]:ring-ring has-[[role=textbox]:focus-visible]:ring-offset-2",
				"forced-colors:has-[[role=textbox]:focus-visible]:[outline:2px_solid_CanvasText]",
				editable && "hover:border-ring/30 hover:shadow-sm",
				disabled && "cursor-not-allowed opacity-50",
				// As a variant, so that it holds while hovered and focused.
				"data-[invalid]:border-destructive",
				className,
			)}
			{...props}
		>
			{readOnly || failed ? null : sections.length > 0 ? (
				<Toolbar
					aria-label={toolbarLabel}
					className="flex-wrap rounded-b-none border-0 border-b border-foreground/[0.08] bg-transparent"
				>
					{sections.map((section, index) => (
						<React.Fragment key={index}>
							{index > 0 ? (
								<ToolbarSeparator />
							) : null}
							{section}
						</React.Fragment>
					))}
				</Toolbar>
			) : ready ? null : (
				// As tall as the toolbar, so the page doesn't jump when it arrives.
				<div className="h-[calc(var(--control-height-sm,2.25rem)+var(--space-2,0.5rem)+1px)] border-b border-foreground/[0.08]" />
			)}
			{failed ? (
				<p role="alert" className="m-0 min-h-32 p-[var(--space-3,0.75rem)] text-muted-foreground">
					{labels.failed}
				</p>
			) : (
				<div className="relative">
					{ready && snapshot.showPlaceholder && placeholder !== undefined ? (
						<span
							aria-hidden="true"
							className="pointer-events-none absolute inset-x-0 top-0 truncate px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)] text-base leading-relaxed text-muted-foreground md:text-sm md:leading-relaxed"
						>
							{placeholder}
						</span>
					) : null}
					{ready ? null : (
						<div role="status" className="absolute inset-0 px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)] text-muted-foreground">
							{labels.loading}
						</div>
					)}
					<div ref={hostRef} aria-busy={!ready || undefined} className="min-h-32" />
				</div>
			)}
			{(name !== undefined || required) && (!missing || holdBack) ? (
				// A text field and not a hidden one, because browsers skip `required` on hidden fields.
				<input
					ref={inputRef}
					type="text"
					tabIndex={-1}
					aria-hidden="true"
					// Without a value there is no name either: an empty string would read as "no text".
					name={missing ? undefined : name}
					value={formValue ?? ""}
					required={required && !readOnly}
					disabled={disabled}
					onChange={() => {}}
					// The browser focuses it to show "Please fill out this field".
					onFocus={() => editor?.commands.focus()}
					className="pointer-events-none absolute bottom-0 start-0 h-px w-full opacity-0"
				/>
			) : null}
		</div>
	);
}

/** Replaces the document without reporting an edit, keeping the cursor as close as it can. */
function replaceContent(editor: Editor, content: string | RichTextJSON) {
	const { from, to } = editor.state.selection;
	editor
		.chain()
		.setMeta("addToHistory", false)
		.setContent(content, { emitUpdate: false })
		.command(({ tr, commands }) => {
			const end = tr.doc.content.size;
			return commands.setTextSelection({ from: Math.min(from, end), to: Math.min(to, end) });
		})
		.run();
}

/**
 * Keeps the cursor in the document while a toolbar button is pressed with a pointer.
 * @returns Nothing.
 */
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

/** After a click the user goes on typing. After Enter or Space focus stays on the toolbar. */
function returnFocus(event: React.MouseEvent, editor: Editor) {
	if (event.detail > 0) editor.commands.focus();
}

const TOOL_CLASSES =
	"min-w-[var(--control-height-sm,2.25rem)] data-[state=on]:bg-foreground/10 data-[state=on]:text-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent";

interface ToolButtonProps {
	spec: ToolSpec;
	name: string;
	editor: Editor;
	snapshot: Snapshot;
	disabled: boolean;
}

/**
 * One formatting button.
 * @returns A toolbar button that reports its state.
 */
function ToolButton({ spec, name, editor, snapshot, disabled }: ToolButtonProps) {
	const active = snapshot.active.includes(spec.tool);
	// Not `disabled`: undoing the last step would drop focus from the button.
	const blocked = snapshot.blocked.includes(spec.tool);
	// People who speak to their computer say what they see, so the name has to hold it.
	const label = spec.text === undefined || name.includes(spec.text) ? name : `${spec.text}, ${name}`;
	return (
		<ToolbarButton
			aria-label={label}
			title={label}
			aria-keyshortcuts={`Control+${spec.shortcut} Meta+${spec.shortcut}`}
			aria-pressed={spec.isActive ? active : undefined}
			aria-disabled={blocked || undefined}
			data-state={active ? "on" : "off"}
			disabled={disabled}
			className={TOOL_CLASSES}
			onMouseDown={keepFocus}
			onClick={(event) => {
				if (blocked) return;
				spec.run(editor);
				returnFocus(event, editor);
			}}
		>
			{spec.text === undefined ? spec.icon : <span className="text-xs font-semibold">{spec.text}</span>}
		</ToolbarButton>
	);
}

interface LinkToolProps {
	labels: RichTextLabels;
	editor: Editor;
	/** Address of the link at the cursor, or null. */
	href: string | null;
	disabled: boolean;
}

/**
 * The link button and the panel to edit the address.
 * @returns A toolbar button with a popover.
 */
function LinkTool({ labels, editor, href, disabled }: LinkToolProps) {
	const id = React.useId();
	const [open, setOpen] = React.useState(false);
	const [url, setUrl] = React.useState("");
	const [invalid, setInvalid] = React.useState(false);
	const doneRef = React.useRef(false);

	const change = (next: boolean) => {
		if (next) {
			setUrl(href ?? "");
			setInvalid(false);
			doneRef.current = false;
		}
		setOpen(next);
	};
	const close = () => {
		doneRef.current = true;
		setOpen(false);
	};
	const apply = () => {
		const address = toLinkUrl(url);
		if (address === undefined) {
			setInvalid(true);
			return;
		}
		if (href === null && editor.state.selection.empty) {
			editor.commands.insertContent({ type: "text", text: url.trim(), marks: [{ type: "link", attrs: { href: address } }] });
		} else {
			editor.chain().extendMarkRange("link").setLink({ href: address }).run();
		}
		close();
	};
	const remove = () => {
		editor.chain().extendMarkRange("link").unsetLink().run();
		close();
	};

	return (
		<Popover open={open} onOpenChange={change}>
			{/* The trigger goes inside: it needs a ref, and ToolbarButton can't take one on React 18. */}
			<ToolbarButton
				asChild
				aria-label={href === null ? labels.addLink : labels.editLink}
				title={href === null ? labels.addLink : labels.editLink}
				disabled={disabled}
				className={cn(TOOL_CLASSES, href !== null && "bg-foreground/10 text-foreground")}
			>
				<PopoverTrigger>
					<Icon path="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
				</PopoverTrigger>
			</ToolbarButton>
			<PopoverContent
				align="start"
				aria-label={labels.link}
				className="flex w-80 max-w-[90vw] flex-col gap-[var(--space-2,0.5rem)]"
				onCloseAutoFocus={(event) => {
					// Back to the text after a change, back to the button after Escape.
					if (!doneRef.current) return;
					event.preventDefault();
					editor.commands.focus();
				}}
			>
				<label htmlFor={`${id}-url`} className="text-sm font-medium">
					{labels.linkAddress}
				</label>
				<Input
					id={`${id}-url`}
					type="text"
					inputMode="url"
					autoComplete="off"
					placeholder="https://example.com"
					value={url}
					aria-invalid={invalid || undefined}
					aria-describedby={invalid ? `${id}-problem` : undefined}
					onChange={(event) => {
						setUrl(event.target.value);
						setInvalid(false);
					}}
					onKeyDown={(event) => {
						if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
						// There is no form here, so Enter can't submit the one around the editor.
						event.preventDefault();
						apply();
					}}
				/>
				<p id={`${id}-problem`} role="alert" className="m-0 text-xs text-destructive empty:hidden">
					{invalid ? labels.invalidLink : null}
				</p>
				<div className="flex justify-end gap-2">
					{href === null ? null : (
						<Button type="button" size="sm" variant="ghost" onClick={remove}>
							{labels.removeLink}
						</Button>
					)}
					<Button type="button" size="sm" onClick={apply}>
						{labels.apply}
					</Button>
				</div>
			</PopoverContent>
		</Popover>
	);
}

/**
 * Line icon for a toolbar button.
 * @returns A decorative icon.
 */
function Icon({ path }: { path: string }) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d={path} />
		</svg>
	);
}

export { RichText };
