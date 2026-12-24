import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./accordion.js";

const items = ["Shipping", "Returns", "Warranty"].map((name) => (
	<AccordionItem key={name} value={name}>
		<AccordionTrigger>{name}</AccordionTrigger>
		<AccordionContent>{name} details</AccordionContent>
	</AccordionItem>
));
const trigger = (name: string) => screen.getByRole("button", { name });

describe("Accordion", () => {
	it("opens one item at a time and ties each panel to its trigger", async () => {
		const user = userEvent.setup();
		render(
			<Accordion type="single" collapsible>
				{items}
			</Accordion>,
		);
		expect(trigger("Shipping")).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByText("Shipping details")).not.toBeInTheDocument();
		await user.click(trigger("Shipping"));
		expect(screen.getByRole("region", { name: "Shipping" })).toHaveTextContent("Shipping details");
		await user.click(trigger("Returns"));
		expect(trigger("Shipping")).toHaveAttribute("aria-expanded", "false");
		expect(trigger("Returns")).toHaveAttribute("aria-expanded", "true");
		await user.click(trigger("Returns"));
		expect(trigger("Returns")).toHaveAttribute("aria-expanded", "false");
	});

	it("keeps several items open with type='multiple'", async () => {
		const user = userEvent.setup();
		render(
			<Accordion type="multiple" defaultValue={["Shipping"]}>
				{items}
			</Accordion>,
		);
		await user.click(trigger("Returns"));
		expect(trigger("Shipping")).toHaveAttribute("aria-expanded", "true");
		expect(trigger("Returns")).toHaveAttribute("aria-expanded", "true");
	});

	it("moves with the arrow keys, Home and End, and toggles from the keyboard", async () => {
		const user = userEvent.setup();
		render(
			<Accordion type="single" collapsible>
				{items}
			</Accordion>,
		);
		await user.tab();
		expect(trigger("Shipping")).toHaveFocus();
		await user.keyboard("{ArrowDown}");
		expect(trigger("Returns")).toHaveFocus();
		await user.keyboard("{End}");
		expect(trigger("Warranty")).toHaveFocus();
		await user.keyboard("{Home}{Enter}");
		expect(trigger("Shipping")).toHaveAttribute("aria-expanded", "true");
		await user.keyboard(" ");
		expect(trigger("Shipping")).toHaveAttribute("aria-expanded", "false");
	});

	it("aligns wrapped questions to the start and merges className", () => {
		render(
			<Accordion type="single">
				<AccordionItem value="a">
					<AccordionTrigger className="extra">Question</AccordionTrigger>
				</AccordionItem>
			</Accordion>,
		);
		expect(trigger("Question")).toHaveClass("text-start", "extra");
	});
});
