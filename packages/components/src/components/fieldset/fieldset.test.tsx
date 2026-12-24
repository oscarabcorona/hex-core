import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { Fieldset, FieldsetDescription, FieldsetLegend } from "./fieldset.js";

describe("Fieldset", () => {
	it("is a group named by its legend", () => {
		render(
			<Fieldset>
				<FieldsetLegend>Billing address</FieldsetLegend>
				<input aria-label="Street" />
			</Fieldset>,
		);
		const group = screen.getByRole("group", { name: "Billing address" });
		expect(group).toContainElement(screen.getByLabelText("Street"));
		expect(group).not.toHaveAttribute("aria-describedby");
	});

	it("is described by its description, and stops when that is removed", () => {
		const { rerender } = render(
			<Fieldset>
				<FieldsetLegend>Billing address</FieldsetLegend>
				<FieldsetDescription>Must match your card</FieldsetDescription>
			</Fieldset>,
		);
		expect(screen.getByRole("group")).toHaveAccessibleDescription("Must match your card");
		rerender(
			<Fieldset>
				<FieldsetLegend>Billing address</FieldsetLegend>
			</Fieldset>,
		);
		expect(screen.getByRole("group")).not.toHaveAttribute("aria-describedby");
	});

	it("disables the controls inside", () => {
		render(
			<Fieldset disabled>
				<FieldsetLegend>Billing address</FieldsetLegend>
				<input aria-label="Street" />
			</Fieldset>,
		);
		expect(screen.getByLabelText("Street")).toBeDisabled();
	});

	it("forwards ref, className and an outside description", () => {
		const ref = createRef<HTMLFieldSetElement>();
		render(
			<>
				<p id="note">Step 2 of 3</p>
				<Fieldset ref={ref} className="max-w-sm" aria-describedby="note">
					<FieldsetLegend className="text-lg">Billing address</FieldsetLegend>
					<FieldsetDescription>Must match your card</FieldsetDescription>
				</Fieldset>
			</>,
		);
		expect(ref.current).toBe(screen.getByRole("group"));
		expect(ref.current).toHaveClass("max-w-sm");
		expect(ref.current).toHaveAccessibleDescription("Step 2 of 3 Must match your card");
		expect(screen.getByText("Billing address")).toHaveClass("text-lg");
	});
});
