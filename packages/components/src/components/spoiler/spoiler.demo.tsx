"use client";

import { Spoiler } from "@hex-core/components";

/**
 * One spoiler that cuts its content, and one whose content already fits.
 * @returns The demo
 */
export function SpoilerDemo() {
	return (
		<div className="flex w-full max-w-md flex-col gap-8 text-sm leading-6">
			<Spoiler maxHeight={96}>
				<p className="mb-3">
					The cabin sleeps six and sits at the end of a gravel road, ten minutes from the lake.
					Firewood, linen and a stocked kitchen are included.
				</p>
				<p className="mb-3">
					Check-in is from 15:00. The key box is to the left of the door, and the code arrives by
					message on the morning of your stay.
				</p>
				<p>
					Bring warm clothes after September. The road is not cleared at night, so arrive before
					dark when snow is forecast, or <a href="#cabin" className="underline">ask the host</a>.
				</p>
			</Spoiler>
			<Spoiler maxHeight={96}>
				<p>This note fits, so it has no button.</p>
			</Spoiler>
		</div>
	);
}
