"use client";

import { DateStrip } from "@hex-core/components";
import * as React from "react";

const TODAY = new Date(2026, 11, 22, 10);

/**
 * DateStrip demo: an endless strip with counts and closed days, and a short one
 * in German whose week starts on Monday.
 * @returns Two strips
 */
export function DateStripDemo() {
	const [day, setDay] = React.useState<Date | null>(new Date(2026, 11, 23));
	return (
		<div className="grid w-full max-w-md gap-8">
			<div className="grid gap-2">
				<DateStrip
					aria-label="Day"
					now={TODAY}
					value={day}
					onValueChange={setDay}
					closed={(date) =>
						date.getDate() === 25 && date.getMonth() === 11
							? "Public holiday"
							: date.getDay() === 0 && "Closed on Sundays"
					}
					mark={(date) => {
						const count = (date.getDate() * 5) % 7;
						return date.getDay() === 0 || count === 0 ? null : { count, label: `${count} open` };
					}}
				/>
				<p className="text-sm text-muted-foreground">
					{day ? `Chosen: ${day.toLocaleDateString("en-US", { dateStyle: "full" })}` : "Choose a day."}
				</p>
			</div>
			<DateStrip
				aria-label="Tag"
				now={TODAY}
				locale="de-DE"
				days={14}
				labels={{ previousWeek: "Vorherige Woche", nextWeek: "Nächste Woche", closed: "Geschlossen" }}
				mark={(date) => (date.getDate() === 24 ? { label: "Heiligabend" } : null)}
			/>
		</div>
	);
}
