// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import axe from "axe-core";
import { expect, it } from "vitest";
import { Button, type ButtonProps } from "../../src/primitives/button/button.js";
import { buttonSchema } from "../../src/primitives/button/button.schema.js";
import { everyOptionSet } from "./options.js";
import { record } from "./record.js";

it("button: every combination renders, is accessible, and clicks only when active", async () => {
	const sets = everyOptionSet(buttonSchema);
	expect(sets).toHaveLength(192);
	for (const set of sets) {
		// The schema's values are checked against the component's types by its own tests.
		const props: ButtonProps = { ...set };
		const label = JSON.stringify(set);
		let clicks = 0;
		const { container } = render(
			<Button {...props} aria-label="Save" onClick={() => (clicks += 1)}>
				{set.asChild ? <a href="#save">Save</a> : "Save"}
			</Button>,
		);
		const roots = container.children;
		expect(roots, label).toHaveLength(1);
		const root = roots[0];
		if (!root) throw new Error(label);
		const inactive = set.disabled === true || set.loading === true;
		fireEvent.click(root);
		expect(clicks, `clicks ${label}`).toBe(inactive ? 0 : 1);
		expect(root.matches(":disabled, [aria-disabled=true]"), `disabled ${label}`).toBe(inactive);
		expect(root.getAttribute("aria-busy"), `busy ${label}`).toBe(set.loading ? "true" : null);
		const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
		expect(violations.map(({ id }) => id), `axe ${label}`).toEqual([]);
		cleanup();
	}
	record({ component: "button", kind: "settings", cases: sets.length, what: "clicks, `disabled` and `loading` with every combination of options" });
}, 120_000);
