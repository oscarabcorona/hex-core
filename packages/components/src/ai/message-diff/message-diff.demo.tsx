"use client";

import { useState } from "react";
import { Button, MessageDiff } from "@hex-core/components";

const LEFT = "The contract renews every 12 months. To cancel, give 30 days of written notice.";
const RIGHT =
	"The contract renews every 12 months unless either side cancels. To cancel, give 60 days of written notice by email.";

/**
 * Demo: two answers with the differing words marked and a preference button.
 * @returns One comparison.
 */
export function MessageDiffDemo() {
	const [preferred, setPreferred] = useState<"left" | "right" | null>("right");
	const prefer = (side: "left" | "right", name: string) => (
		<Button
			size="sm"
			variant={preferred === side ? "default" : "outline"}
			aria-pressed={preferred === side}
			aria-label={`Prefer ${name}`}
			onClick={() => setPreferred(side)}
		>
			{preferred === side ? "Preferred" : "Prefer this"}
		</Button>
	);

	return (
		<MessageDiff
			className="max-w-3xl"
			left={{ label: "Prompt v1", meta: "1.2s · $0.004", content: LEFT, footer: prefer("left", "prompt v1") }}
			right={{ label: "Prompt v2", meta: "1.6s · $0.005", content: RIGHT, footer: prefer("right", "prompt v2") }}
		/>
	);
}
