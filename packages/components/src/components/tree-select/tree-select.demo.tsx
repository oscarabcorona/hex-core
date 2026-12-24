"use client";

import * as React from "react";
import { Label, TreeSelect, type TreeSelectNode } from "@hex-core/components";

const TEAMS: TreeSelectNode[] = [
	{
		value: "engineering",
		label: "Engineering",
		children: [
			{ value: "web", label: "Web" },
			{ value: "mobile", label: "Mobile" },
			{ value: "infra", label: "Infrastructure" },
		],
	},
	{
		value: "go-to-market",
		label: "Go to market",
		children: [
			{ value: "sales", label: "Sales" },
			{ value: "marketing", label: "Marketing" },
		],
	},
	{ value: "legal", label: "Legal", disabled: true },
];

/**
 * TreeSelect demo: one team, several teams with branch checkboxes, and
 * disabled.
 * @returns The demo
 */
export function TreeSelectDemo() {
	const [teams, setTeams] = React.useState<string[]>(["web", "infra"]);
	return (
		<div className="grid gap-6">
			<div className="grid gap-2">
				<Label htmlFor="tree-select-demo-owner">Owner</Label>
				<TreeSelect id="tree-select-demo-owner" data={TEAMS} defaultValue="web" leavesOnly />
			</div>
			<div className="grid gap-2">
				<Label htmlFor="tree-select-demo-reviewers">Reviewers</Label>
				<TreeSelect
					id="tree-select-demo-reviewers"
					multiple
					data={TEAMS}
					value={teams}
					onValueChange={setTeams}
				/>
				<p className="text-xs text-muted-foreground">Value: {teams.join(", ") || "none"}</p>
			</div>
			<div className="grid gap-2">
				<Label htmlFor="tree-select-demo-locked">Locked</Label>
				<TreeSelect id="tree-select-demo-locked" data={TEAMS} defaultValue="sales" disabled />
			</div>
		</div>
	);
}
