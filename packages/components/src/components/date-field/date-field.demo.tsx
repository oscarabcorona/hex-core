"use client";

import { DateField } from "@hex-core/components";

const DUE = new Date(2026, 11, 24);

/**
 * DateField demo: empty, filled, day-first locale, out of range and disabled.
 * @returns Five labelled fields.
 */
export function DateFieldDemo() {
	return (
		<div className="grid gap-4 sm:grid-cols-2">
			<div className="grid content-start justify-items-start gap-1.5">
				<span id="df-empty" className="text-sm font-medium">
					Start date
				</span>
				<DateField aria-labelledby="df-empty" />
			</div>
			<div className="grid content-start justify-items-start gap-1.5">
				<span id="df-filled" className="text-sm font-medium">
					Due date
				</span>
				<DateField aria-labelledby="df-filled" defaultValue={DUE} />
			</div>
			<div className="grid content-start justify-items-start gap-1.5">
				<span id="df-locale" className="text-sm font-medium">
					Day first (en-GB)
				</span>
				<DateField aria-labelledby="df-locale" locale="en-GB" defaultValue={DUE} />
			</div>
			<div className="grid content-start justify-items-start gap-1.5">
				<span id="df-range" className="text-sm font-medium">
					Delivery
				</span>
				<DateField
					aria-labelledby="df-range"
					aria-describedby="df-range-error"
					defaultValue={DUE}
					max={new Date(2026, 11, 20)}
				/>
				<p id="df-range-error" className="text-sm text-destructive">
					Choose a day up to December 20.
				</p>
			</div>
			<div className="grid content-start justify-items-start gap-1.5">
				<span id="df-disabled" className="text-sm font-medium">
					Invoice date
				</span>
				<DateField aria-labelledby="df-disabled" defaultValue={DUE} disabled />
			</div>
		</div>
	);
}
