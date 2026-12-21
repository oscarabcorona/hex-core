"use client";

import { useState } from "react";
import { ApprovalCard, type ApprovalStatus } from "@hex-core/components";

/** ApprovalCard demo: a request to answer, then the compact and answered forms. */
export function ApprovalCardDemo() {
	const [status, setStatus] = useState<ApprovalStatus>("pending");
	return (
		<div className="flex w-full max-w-lg flex-col gap-4">
			<ApprovalCard
				title="Approve the scope of the new website"
				description="Work starts right after you approve. Nothing is published."
				meta="Asked 5 min ago"
				details={[
					{ label: "Cost cap", value: "$5.00" },
					{ label: "Ready by", value: "Today, 18:00" },
					{ label: "Pages", value: "Home, Menu, Visit us" },
					{ label: "Not included", value: "Online payments" },
				]}
				status={status}
				onApprove={() => setStatus("approved")}
				onRequestChange={() => setStatus("changes-requested")}
			/>
			<ApprovalCard
				density="compact"
				title="Approve the delivery"
				meta="Asked 1 h ago"
				details={[{ label: "Checks passed", value: "18 of 18" }]}
				onApprove={() => undefined}
				onRequestChange={() => undefined}
			/>
			<ApprovalCard
				density="compact"
				title="Raise the cost cap to $8.00"
				meta="Answered yesterday"
				status="approved"
			/>
		</div>
	);
}
