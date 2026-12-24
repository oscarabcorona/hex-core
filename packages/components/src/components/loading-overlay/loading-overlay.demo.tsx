"use client";

import { useState } from "react";
import { Button, LoadingOverlay } from "@hex-core/components";

const ROWS = [
	["Invoice 1042", "$320.00"],
	["Invoice 1043", "$1,180.00"],
	["Invoice 1044", "$96.00"],
	["Invoice 1045", "$540.00"],
];

/**
 * LoadingOverlay demo: a list being refreshed, with a switch to lift the cover.
 * @returns The demo.
 */
export function LoadingOverlayDemo() {
	const [loading, setLoading] = useState(true);

	return (
		<div className="flex w-full max-w-md flex-col items-start gap-4">
			<Button variant="outline" size="sm" onClick={() => setLoading((value) => !value)}>
				{loading ? "Finish loading" : "Load again"}
			</Button>
			<LoadingOverlay
				loading={loading}
				label="Refreshing invoices"
				className="w-full rounded-md border border-border"
			>
				<ul className="divide-y divide-border text-sm">
					{ROWS.map(([name, amount]) => (
						<li key={name} className="flex justify-between px-4 py-3">
							<span>{name}</span>
							<span className="tabular-nums">{amount}</span>
						</li>
					))}
				</ul>
			</LoadingOverlay>
		</div>
	);
}
