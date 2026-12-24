"use client";

import { MonthPicker } from "@hex-core/components";

// A past year, so the marker for the current period never shows in screenshots.
const VALUE = new Date(2024, 4, 1);

/**
 * MonthPicker demo: month, quarter and year granularity.
 * @returns Three panels side by side.
 */
export function MonthPickerDemo() {
	return (
		<div className="flex flex-wrap items-start gap-6">
			<div className="grid gap-1.5">
				<span id="mp-month" className="text-sm font-medium">
					Month, from March on
				</span>
				<MonthPicker
					aria-labelledby="mp-month"
					className="rounded-md border"
					defaultValue={VALUE}
					min={new Date(2024, 2, 1)}
				/>
			</div>
			<div className="grid gap-1.5">
				<span id="mp-quarter" className="text-sm font-medium">
					Quarter
				</span>
				<MonthPicker
					aria-labelledby="mp-quarter"
					className="rounded-md border"
					granularity="quarter"
					defaultValue={VALUE}
				/>
			</div>
			<div className="grid gap-1.5">
				<span id="mp-year" className="text-sm font-medium">
					Year
				</span>
				<MonthPicker
					aria-labelledby="mp-year"
					className="rounded-md border"
					granularity="year"
					defaultValue={new Date(2008, 0, 1)}
				/>
			</div>
		</div>
	);
}
