import * as React from "react";
import { codeToHtml } from "shiki";
import { cn } from "../../lib/utils.js";
import { CodeBlockCopy } from "./code-block-copy.js";

/**
 * Languages we surface in the prop type. Plain literal union of real
 * Shiki grammar IDs — kept literal (not `Extract<BundledLanguage, …>`)
 * because Shiki's full bundled-language union is 600+ literals, and
 * deriving from it forced the rollup-dts pass past a 4GB heap. The
 * literals here are all standard Shiki grammar IDs; if Shiki removes
 * one upstream, `codeToHtml` will throw at runtime — acceptable trade.
 */
export type SupportedLang =
	| "bash"
	| "ts"
	| "tsx"
	| "js"
	| "jsx"
	| "json"
	| "css"
	| "html"
	| "md"
	| "py"
	| "text";

const LABEL_TO_LANG: Record<string, SupportedLang> = {
	pnpm: "bash",
	npm: "bash",
	yarn: "bash",
	bun: "bash",
	bash: "bash",
	sh: "bash",
	shell: "bash",
	zsh: "bash",
	ts: "ts",
	typescript: "ts",
	tsx: "tsx",
	js: "js",
	javascript: "js",
	jsx: "jsx",
	json: "json",
	css: "css",
	html: "html",
	md: "md",
	markdown: "md",
	py: "py",
	python: "py",
	text: "text",
	prompt: "text",
	plain: "text",
};

const DEFAULT_THEMES = { light: "github-light-high-contrast", dark: "github-dark" } as const;

function resolveLang(label?: string, language?: SupportedLang): SupportedLang {
	if (language) return language;
	if (label) {
		const fromLabel = LABEL_TO_LANG[label.toLowerCase()];
		if (fromLabel) return fromLabel;
	}
	return "text";
}

/**
 * Syntax-highlighted code block with a language-label header and a copy
 * button. Highlighting runs server-side via Shiki using a dual-theme
 * (default: github-light / github-dark) so the same HTML flips on
 * `data-theme`/`prefers-color-scheme` without client-side rehydration.
 *
 * Async Server Component — render inside RSC trees or pre-render in
 * static contexts. For client-side streaming code blocks, plug Streamdown's
 * built-in code rendering via `Markdown components={{ pre: … }}` instead.
 *
 * @example
 * <CodeBlock label="pnpm" code="pnpm add @hex-core/components" />
 * @example
 * <CodeBlock language="tsx" code={src} />
 */
export interface CodeBlockProps {
	code: string;
	/** Optional header label (e.g. "pnpm", "tsx"). Inferred from `language` if omitted. */
	label?: string;
	/** Explicit Shiki grammar key. Overrides inference from `label`. */
	language?: SupportedLang;
	/** Override the default github-light / github-dark theme pair. */
	themes?: { light: string; dark: string };
	className?: string;
}

/** React 18 has no `use`, and there a component can't return a promise. */
const CAN_AWAIT = "use" in React;

/**
 * Async Server Component that highlights `code` server-side and emits the
 * resulting HTML with a header + copy island. In a React 18 client app it
 * shows the code without colors.
 *
 * @param props - code, optional label/language/themes
 * @returns A bordered card wrapping the highlighted code
 */
function CodeBlock(props: CodeBlockProps) {
	return CAN_AWAIT ? highlight(props) : renderCard(props, null);
}

/**
 * Highlight the code. Shiki keeps its grammars and themes between calls.
 *
 * @param props - The props of the CodeBlock
 * @returns The card with colored code
 */
async function highlight(props: CodeBlockProps) {
	const html = await codeToHtml(props.code, {
		lang: resolveLang(props.label, props.language),
		themes: props.themes ?? DEFAULT_THEMES,
		defaultColor: false,
	});
	return renderCard(props, html);
}

/**
 * Draw the card around the code.
 *
 * @param props - The props of the CodeBlock
 * @param html - The output of Shiki, or null for plain code
 * @returns A bordered card wrapping the code
 */
function renderCard({ code, label, language, className }: CodeBlockProps, html: string | null) {
	const bodyClasses = cn(
		"overflow-x-auto p-4 font-mono text-sm [&_pre]:!bg-transparent",
		// Shiki writes both colors of each word as variables. These pick one.
		"[&_span]:text-[color:var(--shiki-light)] dark:[&_span]:text-[color:var(--shiki-dark)]",
	);
	return (
		<div
			className={cn(
				"group relative overflow-hidden rounded-lg border bg-card text-card-foreground",
				className,
			)}
		>
			<div className="flex items-center justify-between border-b bg-muted/40 px-3 py-1.5">
				<span className="font-mono text-xs font-medium text-muted-foreground">
					{label ?? resolveLang(label, language)}
				</span>
				<CodeBlockCopy code={code} />
			</div>
			{html === null ? (
				<div className={bodyClasses}>
					<pre tabIndex={0}>
						<code>{code}</code>
					</pre>
				</div>
			) : (
				<div
					data-shiki=""
					className={bodyClasses}
					// biome-ignore lint/security/noDangerouslySetInnerHtml: Shiki output is trusted server-rendered HTML
					dangerouslySetInnerHTML={{ __html: html }}
				/>
			)}
		</div>
	);
}

export { CodeBlock };
