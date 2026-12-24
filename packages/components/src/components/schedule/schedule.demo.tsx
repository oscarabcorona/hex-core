"use client";

import { Schedule, type ScheduleEvent } from "@hex-core/components";
import * as React from "react";

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

const EVENTS: ScheduleEvent[] = [
	{
		id: "offsite",
		title: "Team offsite",
		start: at(21, 0),
		end: at(24, 0),
		allDay: true,
		tone: "chart-2",
	},
	{ id: "standup-mon", title: "Standup", start: at(21, 9), end: at(21, 9, 30), tone: "neutral" },
	{ id: "standup-tue", title: "Standup", start: at(22, 9), end: at(22, 9, 30), tone: "neutral" },
	{ id: "review", title: "Design review", start: at(22, 10), end: at(22, 12), tone: "chart-3" },
	{ id: "interview", title: "Interview", start: at(22, 11), end: at(22, 12, 30), tone: "chart-5" },
	{ id: "sync", title: "Vendor sync", start: at(22, 11, 30), end: at(22, 13), tone: "chart-1" },
	{ id: "planning", title: "Planning", start: at(23, 13), end: at(23, 14, 30) },
	{ id: "freeze", title: "Code freeze", start: at(24, 12), end: at(24, 13), tone: "destructive" },
];

/**
 * Schedule demo: a week with overlaps, an all-day event and a fixed clock.
 * @returns The calendar and a line that reports the last action.
 */
export function ScheduleDemo() {
	const [message, setMessage] = React.useState("Pick an event or an empty slot.");
	return (
		<div className="grid w-full gap-2">
			<Schedule
				aria-label="Team calendar"
				events={EVENTS}
				defaultDate={at(22, 0)}
				now={at(23, 11, 15)}
				hourCycle="h12"
				onEventClick={(event) => setMessage(`Opened ${event.title}`)}
				onSlotSelect={(slot) => setMessage(`Picked ${slot.start.toLocaleString("en-US")}`)}
			/>
			<p aria-live="polite" className="text-sm text-muted-foreground">
				{message}
			</p>
		</div>
	);
}
