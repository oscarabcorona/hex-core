import * as React from "react";
import { cn } from "../../lib/utils.js";

/** One row of opening hours in {@link MarketingLocation}. */
export interface MarketingLocationHours {
	/** Day or range of days, e.g. "Monday to Friday". */
	days: React.ReactNode;
	/** Opening times, e.g. "7:00 – 18:00" or "Closed". */
	hours: React.ReactNode;
	/** Emphasize this row, e.g. today's. */
	current?: boolean;
}

/** Props for {@link MarketingLocation}. */
export interface MarketingLocationProps {
	/** Section heading, e.g. "Visit us". */
	title: React.ReactNode;
	/** Opening hours, one row per day or range. */
	hours: ReadonlyArray<MarketingLocationHours>;
	/** Heading above the hours. Defaults to "Opening hours"; pass a translation when needed. */
	hoursLabel?: React.ReactNode;
	/** Street address. Line breaks are yours to place. */
	address?: React.ReactNode;
	/** Phone, email or other ways to reach the place. Pass links. */
	contact?: React.ReactNode;
	/** Map embed or a photo of the entrance. */
	map?: React.ReactNode;
	/** Section eyebrow above the title. */
	eyebrow?: React.ReactNode;
	/** Section subcopy below the heading, e.g. parking or transit. */
	description?: React.ReactNode;
	/** Exceptions below the hours, e.g. holidays. */
	note?: React.ReactNode;
	/** Buttons such as "Get directions" and "Call". */
	actions?: React.ReactNode;
	/** Additional classes applied to the root `<section>`. */
	className?: string;
}

/**
 * Where a place is and when it opens: address, contact links and opening
 * hours beside a map or photo. Presentational and theme-driven. It reads no
 * clock; mark today's row yourself with `current`.
 */
export function MarketingLocation({
	title,
	hours,
	hoursLabel = "Opening hours",
	address,
	contact,
	map,
	eyebrow,
	description,
	note,
	actions,
	className,
}: MarketingLocationProps) {
	return (
		<section className={cn("bg-background py-16 sm:py-24", className)}>
			<div
				className={cn(
					"mx-auto grid max-w-7xl gap-10 px-6 lg:px-8",
					map && "lg:grid-cols-2 lg:gap-16",
				)}
			>
				<div className="flex min-w-0 flex-col gap-8">
					<div className="flex flex-col gap-4">
						{eyebrow ? (
							<p className="text-sm font-semibold uppercase tracking-wide text-primary">{eyebrow}</p>
						) : null}
						<h2 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
							{title}
						</h2>
						{description ? (
							<p className="max-w-prose text-pretty text-lg text-muted-foreground">{description}</p>
						) : null}
					</div>
					{address || contact ? (
						<address className="flex flex-col gap-3 not-italic text-foreground [&_a]:underline [&_a]:underline-offset-4">
							{address ? <div>{address}</div> : null}
							{contact ? <div className="flex flex-col items-start gap-1">{contact}</div> : null}
						</address>
					) : null}
					<div className="flex max-w-md flex-col gap-3">
						<h3 className="text-base font-semibold text-foreground">{hoursLabel}</h3>
						<dl className="flex flex-col divide-y divide-border border-y border-border text-sm">
							{hours.map((row, index) => (
								<div
									key={index}
									className={cn(
										"flex items-baseline justify-between gap-6 py-2.5",
										row.current ? "font-semibold text-foreground" : "text-muted-foreground",
									)}
								>
									<dt>{row.days}</dt>
									<dd className="text-right tabular-nums">{row.hours}</dd>
								</div>
							))}
						</dl>
						{note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
					</div>
					{actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
				</div>
				{map ? (
					<div className="min-h-72 overflow-hidden rounded-2xl bg-muted [&>*]:size-full [&_iframe]:min-h-72 [&_img]:object-cover">
						{map}
					</div>
				) : null}
			</div>
		</section>
	);
}
