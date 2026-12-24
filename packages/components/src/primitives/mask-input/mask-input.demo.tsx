"use client";

import { useState } from "react";
import { Label, MaskInput } from "@hex-core/components";

/**
 * Masks for a phone number, a card expiry date and an order code.
 * @returns The demo.
 */
export function MaskInputDemo() {
	const [raw, setRaw] = useState("4155550123");

	return (
		<div className="grid w-full max-w-xs gap-4">
			<div className="grid gap-1.5">
				<Label htmlFor="mask-input-phone">US phone</Label>
				<MaskInput
					id="mask-input-phone"
					mask="(999) 999-9999"
					placeholder="(555) 010-0000"
					value={raw}
					onValueChange={(value) => setRaw(value)}
				/>
				<p className="text-xs text-muted-foreground">Raw value: {raw || "empty"}</p>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="mask-input-expiry">Card expiry</Label>
				<MaskInput id="mask-input-expiry" mask="99/99" placeholder="MM/YY" />
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="mask-input-order">Order code</Label>
				<MaskInput id="mask-input-order" mask="aa-9999" defaultValue="HX2048" />
			</div>
		</div>
	);
}
