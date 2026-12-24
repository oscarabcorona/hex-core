import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { Kbd, KbdGroup } from "./kbd.js";

/**
 * Text a screen reader gets: everything not hidden from it.
 * @returns The spoken text
 */
function spokenText(element: Element): string {
	const copy = element.cloneNode(true);
	if (!(copy instanceof Element)) return "";
	for (const hidden of copy.querySelectorAll("[aria-hidden='true']")) hidden.remove();
	return copy.textContent ?? "";
}

describe("Kbd", () => {
	it("renders text keys in a kbd element as they are", () => {
		render(<Kbd>Esc</Kbd>);
		expect(screen.getByText("Esc").tagName).toBe("KBD");
	});

	it("gives known symbols a spoken name and hides the symbol", () => {
		render(<Kbd data-testid="key">⌘</Kbd>);
		expect(spokenText(screen.getByTestId("key"))).toBe("Command");
		expect(screen.getByText("⌘")).toHaveAttribute("aria-hidden", "true");
	});

	it("prefers an explicit label", () => {
		render(<Kbd data-testid="key" label="Befehl">⌘</Kbd>);
		expect(spokenText(screen.getByTestId("key"))).toBe("Befehl");
	});

	it("reads a combination with a word between keys", () => {
		render(
			<KbdGroup data-testid="group">
				<Kbd>⌘</Kbd>
				<Kbd>⇧</Kbd>
				<Kbd>P</Kbd>
			</KbdGroup>,
		);
		const group = screen.getByTestId("group");
		expect(group.tagName).toBe("KBD");
		expect(spokenText(group)).toBe("Command plus Shift plus P");
		expect(screen.getAllByText("+")).toHaveLength(2);
	});

	it("supports sequences and hiding the separator", () => {
		render(
			<>
				<KbdGroup data-testid="sequence" separator="then" separatorLabel="then">
					<Kbd>G</Kbd>
					<Kbd>H</Kbd>
				</KbdGroup>
				<KbdGroup data-testid="bare" separator={null}>
					<Kbd>A</Kbd>
					<Kbd>B</Kbd>
				</KbdGroup>
			</>,
		);
		expect(spokenText(screen.getByTestId("sequence"))).toBe("G then H");
		expect(screen.getByTestId("bare").querySelector("[aria-hidden]")).toBeNull();
		expect(spokenText(screen.getByTestId("bare"))).toBe("A plus B");
	});

	it("passes refs and merges classes", () => {
		const key = React.createRef<HTMLElement>();
		const group = React.createRef<HTMLElement>();
		render(
			<KbdGroup ref={group} className="gap-3">
				<Kbd ref={key} className="h-10">K</Kbd>
			</KbdGroup>,
		);
		expect(key.current).toHaveClass("h-10");
		expect(key.current).not.toHaveClass("h-6");
		expect(group.current).toHaveClass("gap-3");
	});
});
