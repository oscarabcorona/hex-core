"use client";

import * as React from "react";
import { Rating } from "@hex-core/components";

/**
 * Rating demo: a clearable input with half steps, a read-only score, the
 * three sizes, a custom icon, and disabled.
 * @returns The demo
 */
export function RatingDemo() {
	const [value, setValue] = React.useState(3.5);
	return (
		<div className="grid gap-6">
			<div className="flex items-center gap-3">
				<Rating
					aria-label="Your rating"
					value={value}
					onValueChange={setValue}
					allowHalf
					clearable
					size="lg"
				/>
				<span className="text-sm tabular-nums text-muted-foreground">
					{value === 0 ? "Not rated" : value.toFixed(1)}
				</span>
			</div>
			<div className="flex items-center gap-2 text-sm">
				<Rating readOnly value={4.3} size="sm" />
				<span className="text-muted-foreground">4.3 from 128 reviews</span>
			</div>
			<Rating
				aria-label="How much do you like it?"
				defaultValue={2}
				icon={
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden="true">
						<path d="M12 20.5S3 15 3 8.9A4.9 4.9 0 0 1 12 6a4.9 4.9 0 0 1 9 2.9c0 6.1-9 11.6-9 11.6z" />
					</svg>
				}
			/>
			<Rating aria-label="Locked rating" defaultValue={4} disabled />
		</div>
	);
}
