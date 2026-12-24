import { transformSync } from "esbuild";
import * as prettier from "prettier";
import * as React from "react";
import { prerender } from "react-dom/static";

/**
 * What rendering one schema example produced.
 *
 * `needs-data` is not a failure: many examples are written for a reader who
 * already has the data (`{items.map(...)}`, `<Message>{response}</Message>`),
 * so the identifiers they reference are not in scope. Those examples cannot
 * become static markup and are skipped. `needs-port` marks an example that
 * composes a control only React can drive (a Radix switch, a slider): its
 * markup would look like a working control and do nothing.
 *
 * Either way the skip has to be listed in `expected-skips.ts`, so a typo or
 * a renamed export, which looks the same from here, fails the build.
 */
export type RenderResult =
	| { kind: "ok"; html: string }
	| { kind: "needs-data"; reason: string }
	| { kind: "needs-port"; reason: string };

/** Values the example code can reference: React plus every component export. */
export type RenderScope = Readonly<Record<string, unknown>>;

/**
 * Markers that would mean React leaked into the output: event handler
 * attributes, hydration markers, or a script the streaming renderer added.
 */
const REACT_LEAKS: ReadonlyArray<{ re: RegExp; label: string }> = [
	{ re: /\son[a-z]+=/i, label: "an inline event handler attribute" },
	{ re: /data-react/i, label: "a data-react* attribute" },
	{ re: /<!--\/?\$/, label: "a Suspense boundary marker" },
	{ re: /<script\b/i, label: "a <script> element" },
	{ re: /<template\b/i, label: "a streaming <template>" },
];

/**
 * Markup only a React widget can drive: Radix internals, or an interactive
 * ARIA role on anything but a native `<input>`.
 */
const INERT_WIDGETS: ReadonlyArray<{ re: RegExp; label: string }> = [
	{ re: /data-radix|--radix-|\bid="radix-/, label: "Radix internals" },
	{
		re: /<(?!input\b)[a-z]+(?:\s+[^\s=>]+(?:="[^"]*")?)*?\s+role="(?:switch|checkbox|slider|radio|radiogroup|combobox|tab|menuitem)"/,
		label: "an interactive ARIA role with no behavior behind it",
	},
	// What it opens renders only once React opens it, so it is not in the markup.
	{ re: /\saria-haspopup="/, label: "a popup trigger with nothing to open" },
];

/** An argument list written as `(...)`: prose shorthand for code left out. */
const ELISION = /\(\s*\.\.\.\s*\)/;

/**
 * Turn an example's JSX snippet into a function body that returns an element.
 *
 * Example code is written for a reader, not a compiler: import lines first,
 * optional statements (`const rows = [...]`), then the JSX. Everything before
 * the first line that starts markup is kept as statements; the rest is
 * wrapped in a fragment and returned.
 * @param code - The example's `code` field
 * @returns JavaScript source for a zero-argument function expression
 */
function compileExample(code: string): string {
	const body = code
		.split("\n")
		.filter((line) => !/^\s*import\s/.test(line))
		.join("\n")
		.trim();
	const markupStart = body.search(/^[<{]/m);
	const statements = markupStart > 0 ? body.slice(0, markupStart) : "";
	const markup = markupStart >= 0 ? body.slice(markupStart) : body;
	const source = `(function () {\n${statements}\nreturn (<>${markup}</>);\n})`;
	return transformSync(source, {
		loader: "tsx",
		jsx: "transform",
		jsxFactory: "React.createElement",
		jsxFragment: "React.Fragment",
	}).code;
}

/**
 * Read a web stream into a string.
 * @param stream - The prerender prelude
 * @returns The decoded HTML
 */
async function readStream(stream: ReadableStream<Uint8Array>): Promise<string> {
	const decoder = new TextDecoder();
	let out = "";
	for await (const chunk of stream) out += decoder.decode(chunk, { stream: true });
	return out + decoder.decode();
}

/** What React writes between text nodes and around a resolved Suspense boundary. */
const RENDERER_COMMENTS = ["<!-- -->", "<!---->", "<!--$-->", "<!--/$-->"];

/**
 * Remove the comments React's renderer writes between adjacent text nodes
 * and around resolved Suspense boundaries. They carry no meaning outside
 * hydration, and a static page is never hydrated. The markers of a boundary
 * that did not resolve (`$?`, `$!`) are kept, for the leak check to report.
 * @param html - Raw prerender output
 * @returns The same markup without React's bookkeeping comments
 */
function stripRendererComments(html: string): string {
	return RENDERER_COMMENTS.reduce((out, comment) => out.split(comment).join(""), html);
}

/**
 * Write class names literally inside `class` attributes.
 *
 * React escapes `&`, `<`, `>` and `'`, which the browser decodes, but
 * Tailwind reads the file as text: `[&amp;&gt;svg]:size-4` is a different
 * candidate from `[&>svg]:size-4` and would never be generated. All four are
 * valid as they are in a double-quoted attribute; `"` is not and stays
 * escaped. `&amp;` goes last so an escaped entity is not decoded twice.
 * @param html - Rendered markup
 * @returns The markup with class values unescaped
 */
function unescapeClassNames(html: string): string {
	return html.replace(/\sclass="([^"]*)"/g, (attr: string, value: string) =>
		value.includes("&")
			? ` class="${value
					.replaceAll("&lt;", "<")
					.replaceAll("&gt;", ">")
					.replaceAll("&#x27;", "'")
					.replaceAll("&amp;", "&")}"`
			: attr,
	);
}

/**
 * Format markup the way the installed files are read: tabs, the repo's
 * print width, and one element per line where it fits.
 * @param html - Markup to format
 * @returns Prettier-formatted HTML without a trailing newline
 */
export async function formatHtml(html: string): Promise<string> {
	const formatted = await prettier.format(html, {
		parser: "html",
		useTabs: true,
		printWidth: 100,
		htmlWhitespaceSensitivity: "css",
	});
	return formatted.trimEnd();
}

/**
 * Check rendered markup for anything React-specific.
 * @param html - Rendered markup
 * @returns The labels of every leak found (empty when the markup is clean)
 */
export function findReactLeaks(html: string): string[] {
	return REACT_LEAKS.filter(({ re }) => re.test(html)).map(({ label }) => label);
}

/**
 * Find controls in rendered markup that only React could operate.
 * @param html - Rendered markup
 * @returns The labels of everything found (empty when the markup works as it is)
 */
export function findInertWidgets(html: string): string[] {
	return INERT_WIDGETS.filter(({ re }) => re.test(html)).map(({ label }) => label);
}

/**
 * Render one schema example to static, formatted HTML.
 *
 * Uses `prerender` rather than `renderToStaticMarkup` because some
 * server-safe components suspend (CodeBlock highlights asynchronously), and
 * `prerender` waits for every boundary to resolve before it returns.
 * @param code - The example's JSX `code`
 * @param scope - Identifiers the code may use (React and the component exports)
 * @returns The formatted HTML, or `needs-data` when the example references
 *   values the reader is expected to supply, or `needs-port` when it uses a
 *   control that does nothing without React
 * @throws {Error} When the example fails for any other reason, or the
 *   output contains React markers
 */
export async function renderExample(code: string, scope: RenderScope): Promise<RenderResult> {
	// `{items.map(...)}` is an elision for the reader, not code; it cannot
	// compile, and it always stands for data the reader supplies.
	if (ELISION.test(code)) return { kind: "needs-data", reason: "the example elides code with (...)" };
	const js = compileExample(code);
	const names = ["React", ...Object.keys(scope)];
	const values = [React, ...Object.values(scope)];
	const factory = new Function(...names, `return ${js}`);

	let element: unknown;
	try {
		const make: unknown = factory(...values);
		if (typeof make !== "function") throw new Error("example did not compile to a function");
		element = make();
	} catch (error) {
		if (error instanceof ReferenceError) return { kind: "needs-data", reason: error.message };
		throw error;
	}
	if (!React.isValidElement(element)) throw new Error("example did not produce a React element");

	let raw: string;
	// An error inside a Suspense boundary does not reject: React reports it
	// here and leaves the fallback for the client to retry.
	const boundaryErrors: unknown[] = [];
	try {
		const { prelude } = await prerender(element, { onError: (error) => void boundaryErrors.push(error) });
		raw = await readStream(prelude);
		if (boundaryErrors.length > 0) throw boundaryErrors[0];
	} catch (error) {
		// A ReferenceError thrown during render (inside a component body that
		// reads a free variable) is the same "bring your own data" case.
		if (error instanceof ReferenceError) return { kind: "needs-data", reason: error.message };
		throw error;
	}

	const html = unescapeClassNames(stripRendererComments(raw));
	// A closed Dialog or Sheet renders nothing until it is opened, which a
	// static page never does.
	if (html.trim() === "") return { kind: "needs-data", reason: "renders nothing until opened" };
	const inert = findInertWidgets(html);
	if (inert.length > 0) return { kind: "needs-port", reason: `contains ${inert.join(" and ")}` };
	const leaks = findReactLeaks(html);
	if (leaks.length > 0) throw new Error(`rendered markup contains ${leaks.join(", ")}`);
	return { kind: "ok", html: await formatHtml(html) };
}
