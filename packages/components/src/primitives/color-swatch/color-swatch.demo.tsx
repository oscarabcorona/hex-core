"use client";

import { ColorSwatch, ColorSwatchGroup, ColorSwatchItem } from "@hex-core/components";
import * as React from "react";

const COLORS = [
	{ value: "white", label: "White", color: "#ffffff" },
	{ value: "sand", label: "Sand", color: "#e7d8b8" },
	{ value: "coral", label: "Coral", color: "#e76f51" },
	{ value: "teal", label: "Teal", color: "#2a9d8f" },
	{ value: "navy", label: "Navy", color: "#1d3557" },
	{ value: "black", label: "Black", color: "#000000" },
];

const items = COLORS.map((item) => <ColorSwatchItem key={item.value} {...item} />);

/**
 * ColorSwatch demo: static swatches, then pickers with the mark on a light and
 * on a dark color, square large swatches and a disabled group.
 * @returns Five labelled rows.
 */
export function ColorSwatchDemo() {
	const [color, setColor] = React.useState("white");
	return (
		<div className="grid gap-5">
			<div className="grid gap-1.5">
				<span className="text-sm font-medium">Static</span>
				<div className="flex gap-2">
					{COLORS.map(({ value, label, color: css }) => (
						<ColorSwatch key={value} color={css} label={label} size="sm" />
					))}
				</div>
			</div>
			<div className="grid gap-1.5">
				<span id="cs-light" className="text-sm font-medium">
					Case color: {COLORS.find((item) => item.value === color)?.label}
				</span>
				<ColorSwatchGroup aria-labelledby="cs-light" value={color} onValueChange={setColor}>
					{items}
				</ColorSwatchGroup>
			</div>
			<div className="grid gap-1.5">
				<span id="cs-dark" className="text-sm font-medium">
					Strap color
				</span>
				<ColorSwatchGroup aria-labelledby="cs-dark" defaultValue="black">
					{items}
				</ColorSwatchGroup>
			</div>
			<div className="grid gap-1.5">
				<span id="cs-square" className="text-sm font-medium">
					Large squares
				</span>
				<ColorSwatchGroup
					aria-labelledby="cs-square"
					size="lg"
					shape="square"
					defaultValue="teal"
				>
					{items}
				</ColorSwatchGroup>
			</div>
			<div className="grid gap-1.5">
				<span id="cs-disabled" className="text-sm font-medium">
					Disabled
				</span>
				<ColorSwatchGroup aria-labelledby="cs-disabled" defaultValue="coral" disabled>
					{items}
				</ColorSwatchGroup>
			</div>
		</div>
	);
}
