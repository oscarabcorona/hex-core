import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import * as Hex from "../index.js";

const OPTIONS = [{ value: "a", label: "A" }];

/** Every text field and select trigger that draws its own border. */
const FIELDS: Readonly<Record<string, ReactElement>> = {
	Input: <Hex.Input aria-label="Field" />,
	Textarea: <Hex.Textarea aria-label="Field" />,
	BasicSelect: (
		<Hex.BasicSelect aria-label="Field">
			<option>A</option>
		</Hex.BasicSelect>
	),
	Select: (
		<Hex.Select>
			<Hex.SelectTrigger aria-label="Field" />
		</Hex.Select>
	),
	InputGroup: (
		<Hex.InputGroup>
			<Hex.InputGroupInput aria-label="Field" />
		</Hex.InputGroup>
	),
	Combobox: <Hex.Combobox aria-label="Field" options={OPTIONS} />,
	MultiCombobox: <Hex.MultiCombobox aria-label="Field" options={OPTIONS} />,
	Autocomplete: <Hex.Autocomplete aria-label="Field" suggestions={["A"]} />,
	TagsInput: <Hex.TagsInput aria-label="Field" />,
	DateField: <Hex.DateField aria-label="Field" />,
	DatePicker: <Hex.DatePicker aria-label="Field" />,
	DateRangePicker: <Hex.DateRangePicker aria-label="Field" />,
	DateTimePicker: <Hex.DateTimePicker aria-label="Field" />,
	TimePicker: <Hex.TimePicker aria-label="Field" />,
	ColorPicker: <Hex.ColorPicker aria-label="Field" value="#336699" onChange={() => {}} />,
	Cascader: <Hex.Cascader aria-label="Field" options={OPTIONS} />,
	TreeSelect: <Hex.TreeSelect aria-label="Field" data={[{ value: "a", label: "A" }]} />,
};

describe("fields have one edge", () => {
	it.each(Object.entries(FIELDS))("%s", (_name, field) => {
		const { container } = render(field);
		const edges = [...container.querySelectorAll(".border-input:not(.border-0)")];
		expect(edges.length).toBeGreaterThan(0);
		for (const edge of edges) {
			// A ring inside the border reads as a second stroke.
			expect(edge.className).not.toMatch(/(?:^|\s)inset-ring-1/);
			expect(edge).toHaveClass("shadow-xs");
		}
	});
});
