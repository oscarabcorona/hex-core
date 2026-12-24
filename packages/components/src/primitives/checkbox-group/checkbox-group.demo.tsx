"use client";

import { CheckboxGroup, CheckboxGroupItem, CheckboxGroupParent } from "@hex-core/components";

const CHANNELS = ["email", "push", "sms"];

/**
 * CheckboxGroup demo: a select-all parent in its mixed state, with
 * descriptions and a disabled option.
 * @returns The demo
 */
export function CheckboxGroupDemo() {
	return (
		<div className="grid gap-3">
			<p id="checkbox-group-demo-label" className="text-sm font-medium">
				Notifications
			</p>
			<CheckboxGroup
				aria-labelledby="checkbox-group-demo-label"
				allValues={CHANNELS}
				defaultValue={["email"]}
			>
				<CheckboxGroupParent>All channels</CheckboxGroupParent>
				<div className="grid gap-3 ps-6">
					<CheckboxGroupItem value="email" description="A digest every morning.">
						Email
					</CheckboxGroupItem>
					<CheckboxGroupItem value="push" description="As things happen.">
						Push
					</CheckboxGroupItem>
					<CheckboxGroupItem value="sms" description="Add a phone number first." disabled>
						Text message
					</CheckboxGroupItem>
				</div>
			</CheckboxGroup>
		</div>
	);
}
