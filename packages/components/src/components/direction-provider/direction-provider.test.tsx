import { Slider } from "@base-ui/react/slider";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { Tabs, TabsList, TabsTrigger } from "../tabs/tabs.js";
import {
	DirectionProvider,
	type ReadingDirection,
	useReadingDirection,
} from "./direction-provider.js";

/**
 * Prints the current direction.
 * @returns The test tree.
 */
function Probe() {
	return <output>{useReadingDirection()}</output>;
}

describe("DirectionProvider", () => {
	it("sets dir on the wrapper and exposes the direction", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(
			<DirectionProvider direction="rtl" ref={ref} className="extra">
				<Probe />
			</DirectionProvider>,
		);
		expect(ref.current).toHaveAttribute("dir", "rtl");
		expect(ref.current).toHaveClass("extra");
		expect(screen.getByRole("status")).toHaveTextContent("rtl");
	});

	it("defaults to ltr without a provider, and the nearest provider wins", () => {
		const { rerender } = render(<Probe />);
		expect(screen.getByRole("status")).toHaveTextContent("ltr");
		rerender(
			<DirectionProvider direction="rtl">
				<DirectionProvider direction="ltr">
					<Probe />
				</DirectionProvider>
			</DirectionProvider>,
		);
		expect(screen.getByRole("status")).toHaveTextContent("ltr");
	});

	it("flips arrow keys in Base UI controls", async () => {
		const user = userEvent.setup();
		const tree = (direction: ReadingDirection) => (
			<DirectionProvider direction={direction} key={direction}>
				<Slider.Root defaultValue={50}>
					<Slider.Control>
						<Slider.Track>
							<Slider.Thumb aria-label="Volume" />
						</Slider.Track>
					</Slider.Control>
				</Slider.Root>
			</DirectionProvider>
		);
		const { rerender } = render(tree("ltr"));
		await user.tab();
		await user.keyboard("{ArrowRight}");
		expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "51");
		rerender(tree("rtl"));
		await user.tab();
		await user.keyboard("{ArrowRight}");
		expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "49");
	});

	it("flips arrow keys in Radix controls", async () => {
		const user = userEvent.setup();
		const tree = (direction: ReadingDirection) => (
			<DirectionProvider direction={direction} key={direction}>
				<Tabs defaultValue="b">
					<TabsList>
						<TabsTrigger value="a">A</TabsTrigger>
						<TabsTrigger value="b">B</TabsTrigger>
						<TabsTrigger value="c">C</TabsTrigger>
					</TabsList>
				</Tabs>
			</DirectionProvider>
		);
		const { rerender } = render(tree("ltr"));
		await user.tab();
		await user.keyboard("{ArrowRight}");
		expect(screen.getByRole("tab", { name: "C" })).toHaveFocus();
		rerender(tree("rtl"));
		await user.tab();
		await user.keyboard("{ArrowRight}");
		expect(screen.getByRole("tab", { name: "A" })).toHaveFocus();
	});
});
