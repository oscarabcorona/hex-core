"use client";

import { Button, DateStrip, SlotPicker, type SlotPickerSlot } from "@hex-core/components";
import * as React from "react";

const TODAY = new Date(2026, 11, 22, 8);
const FULL_DAY = 24;

/**
 * Example times of a day: every half hour, one day without a free time.
 * @returns The slots
 */
function slotsOf(day: Date): SlotPickerSlot[] {
	return [9, 9.5, 10, 11, 13, 14, 14.5, 16, 17.5, 18].map((hour, index) => {
		const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(hour), (hour % 1) * 60);
		const id = `${day.getMonth() + 1}-${day.getDate()}-${hour}`;
		if (day.getDate() === FULL_DAY || (index + day.getDate()) % 4 === 0) return { id, start, state: "taken" };
		return index % 5 === 1 ? { id, start, state: "few", left: 2 } : { id, start };
	});
}

/**
 * SlotPicker demo: a day in a DateStrip, then its times. The 24th is full, and a
 * button lets someone else take the chosen time.
 * @returns A day and time picker
 */
export function SlotPickerDemo() {
	const [day, setDay] = React.useState(new Date(2026, 11, 23));
	const [chosen, setChosen] = React.useState<SlotPickerSlot | null>(null);
	const [takenIds, setTakenIds] = React.useState<string[]>([]);
	const slots = slotsOf(day).map((slot): SlotPickerSlot =>
		takenIds.includes(slot.id) ? { ...slot, state: "taken" } : slot,
	);
	const isLost = chosen !== null && takenIds.includes(chosen.id);
	return (
		<div className="grid w-full max-w-md gap-4">
			<DateStrip
				aria-label="Day"
				now={TODAY}
				value={day}
				onValueChange={setDay}
				closed={(date) => date.getDay() === 0 && "Closed on Sundays"}
				mark={(date) => {
					if (date.getDay() === 0) return null;
					const count = slotsOf(date).filter((slot) => slot.state !== "taken").length;
					return { count, label: count === 1 ? "1 free time" : `${count} free times` };
				}}
			/>
			<SlotPicker
				aria-label="Time"
				day={day}
				slots={slots}
				value={chosen?.id ?? null}
				onValueChange={(_id, slot) => setChosen(slot)}
				onNextFree={() => setDay(new Date(2026, 11, FULL_DAY + 1))}
			/>
			<div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
				<span className="me-auto">
					{chosen && !isLost
						? chosen.start.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
						: "No time chosen"}
				</span>
				<Button
					variant="outline"
					size="sm"
					disabled={!chosen || isLost}
					onClick={() => chosen && setTakenIds([...takenIds, chosen.id])}
				>
					Let someone else take it
				</Button>
			</div>
		</div>
	);
}
