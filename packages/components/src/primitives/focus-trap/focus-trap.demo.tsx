"use client";

import { useState } from "react";
import { Button, FocusTrap, Input } from "@hex-core/components";

/**
 * FocusTrap demo: turning the trap on keeps Tab inside the card until it is released.
 * @returns The demo.
 */
export function FocusTrapDemo() {
	const [active, setActive] = useState(false);

	return (
		<div className="flex w-full max-w-sm flex-col items-start gap-4">
			<Button variant="outline" onClick={() => setActive(true)}>
				Edit shipping note
			</Button>
			<FocusTrap
				active={active}
				role="group"
				aria-label="Shipping note"
				className="flex w-full flex-col gap-3 rounded-md border border-border bg-card p-4 text-card-foreground"
			>
				<Input aria-label="Note" defaultValue="Leave at the front desk" />
				<div className="flex items-center gap-2">
					<Button size="sm" onClick={() => setActive(false)}>
						Done
					</Button>
					<span className="text-sm text-muted-foreground">
						{active ? "Tab stays in this card." : "Tab moves freely."}
					</span>
				</div>
			</FocusTrap>
		</div>
	);
}
