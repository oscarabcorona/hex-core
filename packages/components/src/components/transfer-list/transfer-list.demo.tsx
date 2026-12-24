"use client";

import { TransferList, type TransferListItem } from "@hex-core/components";

const COLUMNS: TransferListItem[] = [
	{ value: "name", label: "Name", disabled: true },
	{ value: "email", label: "Email" },
	{ value: "role", label: "Role" },
	{ value: "team", label: "Team" },
	{ value: "location", label: "Location" },
	{ value: "joined", label: "Joined" },
	{ value: "last-seen", label: "Last seen" },
];

/**
 * TransferList demo: choosing table columns, with search and a locked column.
 * @returns The demo
 */
export function TransferListDemo() {
	return (
		<div className="w-full max-w-2xl">
			<TransferList
				aria-label="Table columns"
				items={COLUMNS}
				defaultValue={["name", "email", "role"]}
				sourceTitle="Hidden"
				targetTitle="Visible"
				searchable
			/>
		</div>
	);
}
