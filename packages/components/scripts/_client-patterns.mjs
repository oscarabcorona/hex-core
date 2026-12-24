/**
 * Shared classifier used by `audit-use-client.mjs` (build-time census +
 * doc input) and `inject-use-client.mjs` (postbuild directive injection).
 *
 * Single source of truth for "what counts as client-only?" so the two
 * scripts can't drift apart. A previous review caught Stepper + TimePicker
 * being misclassified as RSC-safe because the JSX-handler pattern lived in
 * only one of the two scripts — extracting the patterns + walker into this
 * module prevents that class of bug.
 *
 * False-positive direction (intentional): a pure-server helper named
 * `useTokens()` would trip the `\buse[A-Z]\w*\s*\(` pattern and be marked
 * client. We accept that — false-positive client is a perf miss; false-
 * negative client (this review's P1) is a runtime crash. Tighten the
 * pattern only if a real false positive shows up.
 */

import * as fs from "node:fs";
import * as path from "node:path";

export const CLIENT_PATTERNS = [
	// Library imports that always force client
	/from ['"]@radix-ui\//,
	/from ['"]@base-ui\//,
	/from ['"]embla-carousel-react['"]/,
	/from ['"]@tiptap\//,
	/from ['"]react-hook-form['"]/,
	/from ['"]@hookform\//,
	/from ['"]cmdk['"]/,
	/from ['"]vaul['"]/,
	/from ['"]sonner['"]/,
	/from ['"]react-day-picker['"]/,
	/from ['"]input-otp['"]/,
	/from ['"]react-resizable-panels['"]/,
	/from ['"]next-themes['"]/,
	/from ['"]next\//,
	/from ['"]streamdown['"]/,
	// React hook calls — `useX(` covers useState/useEffect/useRef/useReducer/
	// useContext/useId/useMemo/useCallback/useLayoutEffect/useTransition/
	// useDeferredValue/useSyncExternalStore/useFormStatus and any custom
	// hook a component reaches for. False-positive direction documented above.
	/\buse[A-Z]\w*\s*\(/,
	// Inline JSX event handlers — `onClick={…}`, `onChange={(e) => …}`,
	// `onFocus={fn}`, etc. React 19 + Next.js RSC bans serializing function
	// props from Server Components, so any file passing a handler INTO a
	// JSX element must be client-only.
	//
	// Known false-positive matches (acceptable — flips a file to client
	// when it could have stayed server, never the other way):
	//   - destructured-default props: `function F({ onClick = () => {} })`
	//   - non-JSX assignments: `const onChange = (e) => {}` outside markup
	// Tightening to `<…\bon[A-Z]…={` would require multiline JSX awareness
	// the regex doesn't have. Accept the false positive — the cost is one
	// extra "use client" directive per misidentified file, vs the
	// false-negative cost which is a runtime crash.
	/\bon[A-Z]\w*\s*=\s*[{(]/,
	// Explicit author opt-in. Honors a `"use client"` directive even when
	// the file itself contains no client-only API or handler — the canonical
	// case is a composition wrapper (e.g. ChainOfThought wraps Reasoning,
	// inheriting client-only state) that doesn't itself import Radix or
	// reach for a hook. Placed last so the more frequently-matching import +
	// hook + handler patterns short-circuit `Array.some()` first; this rule
	// only runs for the small fraction of files that don't trip any other
	// signal but still declare client.
	//
	// Known false-positive direction (acceptable, same as other patterns):
	// a multiline template literal whose start-of-line is `"use client"`
	// will trip this. Files under `packages/components/src/` are very
	// unlikely to embed a string with that exact shape, and a false
	// positive only over-classifies as client (perf miss), never the
	// other way around (which would be a runtime crash).
	/^\s*("use client"|'use client')\s*;?/m,
];

/**
 * Walk a directory recursively, returning every source file that tsdown
 * turns into a dist entry: each `.tsx`, plus the plain-`.ts` hooks under
 * `hooks/<name>/`, which are entries too and just as client-only.
 *
 * Must stay in sync with the entry globs and `ignore` list in
 * `tsdown.config.ts`: tests, demos and schemas are colocated with their
 * component, and `_shared/` helpers are inlined where they are used. Both are
 * excluded from the build, so a source file here without a
 * `dist/` counterpart is a real entry-name regression rather than an
 * expected omission.
 * @param {string} dir
 * @returns {string[]}
 */
export function walkEntrySources(dir) {
	const out = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name !== "_shared") out.push(...walkEntrySources(full));
		} else if (entry.isFile() && isEntrySource(full)) out.push(full);
	}
	return out;
}

/**
 * @param {string} file - Absolute or relative source path
 * @returns {boolean} true if tsdown builds this file as an entry
 */
function isEntrySource(file) {
	const name = path.basename(file);
	if (/\.(test|demo|schema)\.tsx?$/.test(name)) return false;
	if (name.endsWith(".tsx")) return true;
	return name.endsWith(".ts") && path.basename(path.dirname(path.dirname(file))) === "hooks";
}

/**
 * @param {string} sourceContent - Source file contents
 * @returns {boolean} true if any client pattern matches
 */
export function isClientSource(sourceContent) {
	return CLIENT_PATTERNS.some((p) => p.test(sourceContent));
}

/**
 * @param {string} fileContent - File content
 * @returns {boolean} true if the first 3 lines contain `"use client"`
 */
export function hasUseClientDirective(fileContent) {
	return /^\s*("use client"|'use client')\s*;?/m.test(
		fileContent.split("\n").slice(0, 3).join("\n"),
	);
}

/**
 * Classify every entry source under `srcDir`. Returned shape mirrors what
 * `audit-use-client.mjs` emits for downstream consumers (CI report, the
 * inject script, the bundle test).
 * @param {string} srcDir
 * @returns {Record<string, "client" | "server">}
 */
export function classifySources(srcDir) {
	const result = {};
	for (const file of walkEntrySources(srcDir)) {
		const rel = path.relative(srcDir, file);
		const content = fs.readFileSync(file, "utf8");
		result[rel] = isClientSource(content) ? "client" : "server";
	}
	return result;
}
