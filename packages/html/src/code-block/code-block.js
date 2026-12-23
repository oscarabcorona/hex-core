/**
 * Hex code block behavior: a button with data-hex-copy copies the text of the
 * <pre> in the same block.
 *
 * The button's aria-label and title say "Copied" (or "Copy failed") for a
 * moment, then go back.
 *
 * Load it once per page with <script type="module" src="components/hex/code-block.js">.
 * Call init(root) again after inserting new markup; it skips what it has
 * already bound.
 */

const RESET_DELAY_MS = 1500;

const bound = new WeakSet();

/**
 * Find the code a copy button belongs to: the <pre> in its nearest ancestor
 * that holds one.
 * @param {Element} button - The copy button
 * @returns {Element | null} The <pre>, or null when there is none
 */
function codeFor(button) {
	for (let el = button.parentElement; el; el = el.parentElement) {
		const pre = el.querySelector("pre");
		if (pre) return pre;
	}
	return null;
}

/**
 * Bind every copy button under root.
 * @param {ParentNode} [root] - Where to look for new markup (defaults to the whole document)
 */
export function init(root = document) {
	for (const button of root.querySelectorAll("[data-hex-copy]")) {
		if (bound.has(button)) continue;
		bound.add(button);
		const idle = button.getAttribute("aria-label") ?? "Copy code";
		let timer;

		const say = (label) => {
			button.setAttribute("aria-label", label);
			button.setAttribute("title", label);
		};

		button.addEventListener("click", async () => {
			clearTimeout(timer);
			try {
				await navigator.clipboard.writeText(codeFor(button)?.textContent ?? "");
				say("Copied");
			} catch {
				say("Copy failed");
			}
			timer = setTimeout(() => say(idle), RESET_DELAY_MS);
		});
	}
}

if (typeof document !== "undefined") {
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init());
	else init();
}
