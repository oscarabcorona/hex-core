"use client";

import { Confirmation } from "@hex-core/components";

/**
 * Demo: a risky call, one with a preview and a checkbox, and a decided one.
 * @returns Three approval cards.
 */
export function ConfirmationDemo() {
	return (
		<div className="flex w-full max-w-lg flex-col gap-4">
			<Confirmation
				title="Refund $40.00 to Ana López?"
				description="The money goes back to her card in 5 to 10 days."
				toolName="createRefund"
				args={{ order: "A-1042", amount: 40, currency: "USD" }}
				risk="high"
				approveLabel="Refund $40.00"
				askReason
			/>
			<Confirmation
				title="Send this email?"
				rememberLabel="Send emails to Ana without asking"
				approveLabel="Send"
				rejectLabel="Don't send"
			>
				<blockquote className="m-0 border-s-2 border-border ps-3 text-muted-foreground">
					Hi Ana, your refund is on its way. It should arrive within 10 days.
				</blockquote>
			</Confirmation>
			<Confirmation title="Search the public docs?" toolName="searchDocs" risk="low" defaultState="approved" />
		</div>
	);
}
