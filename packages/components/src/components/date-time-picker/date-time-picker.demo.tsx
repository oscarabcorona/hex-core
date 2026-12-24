"use client";

import { DateTimePicker } from "@hex-core/components";

const START = new Date(2026, 11, 24, 14, 30);

/**
 * DateTimePicker demo: empty, 12-hour, 24-hour with limits, and disabled.
 * @returns Four labelled pickers.
 */
export function DateTimePickerDemo() {
	return (
		<div className="grid gap-4 sm:grid-cols-2">
			<div className="grid content-start justify-items-start gap-1.5">
				<span id="dtp-empty" className="text-sm font-medium">
					Reminder
				</span>
				<DateTimePicker aria-labelledby="dtp-empty" defaultTime="09:00" />
			</div>
			<div className="grid content-start justify-items-start gap-1.5">
				<span id="dtp-12" className="text-sm font-medium">
					Starts (12-hour)
				</span>
				<DateTimePicker aria-labelledby="dtp-12" hourCycle="h12" defaultValue={START} />
			</div>
			<div className="grid content-start justify-items-start gap-1.5">
				<span id="dtp-24" className="text-sm font-medium">
					Starts (24-hour)
				</span>
				<DateTimePicker
					aria-labelledby="dtp-24"
					hourCycle="h23"
					minuteStep={15}
					defaultValue={START}
					min={new Date(2026, 11, 1, 9)}
					max={new Date(2026, 11, 31, 18)}
				/>
			</div>
			<div className="grid content-start justify-items-start gap-1.5">
				<span id="dtp-disabled" className="text-sm font-medium">
					Published
				</span>
				<DateTimePicker aria-labelledby="dtp-disabled" value={START} disabled />
			</div>
		</div>
	);
}
