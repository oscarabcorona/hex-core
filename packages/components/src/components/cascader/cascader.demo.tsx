"use client";

import * as React from "react";
import { Cascader, type CascaderOption, Label } from "@hex-core/components";

const PLACES: CascaderOption[] = [
	{
		value: "es",
		label: "Spain",
		children: [
			{
				value: "cat",
				label: "Catalonia",
				children: [
					{ value: "bcn", label: "Barcelona" },
					{ value: "gir", label: "Girona" },
				],
			},
			{ value: "mad", label: "Madrid", children: [{ value: "madrid", label: "Madrid" }] },
		],
	},
	{
		value: "gt",
		label: "Guatemala",
		children: [
			{ value: "sac", label: "Sacatepéquez", children: [{ value: "ant", label: "Antigua" }] },
		],
	},
	{ value: "aq", label: "Antarctica", disabled: true },
];

/**
 * Cascader demo: a city picker, one where any level can be chosen, and
 * disabled.
 * @returns The demo
 */
export function CascaderDemo() {
	const [path, setPath] = React.useState<string[]>(["es", "cat", "bcn"]);
	return (
		<div className="grid gap-6">
			<div className="grid gap-2">
				<Label htmlFor="cascader-demo-city">City</Label>
				<Cascader
					id="cascader-demo-city"
					options={PLACES}
					value={path}
					onValueChange={setPath}
					className="w-full max-w-80"
				/>
				<p className="text-xs text-muted-foreground">Path: {path.join(" > ")}</p>
			</div>
			<div className="grid gap-2">
				<Label htmlFor="cascader-demo-area">Shipping area</Label>
				<Cascader
					id="cascader-demo-area"
					options={PLACES}
					selectParents
					placeholder="Any level"
					className="w-full max-w-80"
				/>
			</div>
			<div className="grid gap-2">
				<Label htmlFor="cascader-demo-locked">Locked</Label>
				<Cascader
					id="cascader-demo-locked"
					options={PLACES}
					defaultValue={["gt", "sac", "ant"]}
					disabled
					className="w-full max-w-80"
				/>
			</div>
		</div>
	);
}
