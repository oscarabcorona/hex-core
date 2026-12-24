"use client";

import { DateRangePicker } from "@hex-core/components";

const TRIP = { from: new Date(2026, 11, 3), to: new Date(2026, 11, 9) };

/**
 * DateRangePicker demo: empty, with presets and limits, and disabled.
 * @returns Three labelled pickers.
 */
export function DateRangePickerDemo() {
	return (
		<div className="grid gap-4">
			<div className="grid justify-items-start gap-1.5">
				<span id="drp-empty" className="text-sm font-medium">
					Time off
				</span>
				<DateRangePicker aria-labelledby="drp-empty" />
			</div>
			<div className="grid justify-items-start gap-1.5">
				<span id="drp-presets" className="text-sm font-medium">
					Report period
				</span>
				<DateRangePicker
					aria-labelledby="drp-presets"
					defaultValue={TRIP}
					min={new Date(2026, 9, 1)}
					max={new Date(2026, 11, 31)}
					presets={[
						{
							label: "October",
							range: { from: new Date(2026, 9, 1), to: new Date(2026, 9, 31) },
						},
						{
							label: "November",
							range: { from: new Date(2026, 10, 1), to: new Date(2026, 10, 30) },
						},
						{
							label: "Quarter 4",
							range: { from: new Date(2026, 9, 1), to: new Date(2026, 11, 31) },
						},
					]}
				/>
			</div>
			<div className="grid justify-items-start gap-1.5">
				<span id="drp-disabled" className="text-sm font-medium">
					Locked period
				</span>
				<DateRangePicker aria-labelledby="drp-disabled" value={TRIP} disabled />
			</div>
		</div>
	);
}
