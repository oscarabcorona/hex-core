import { UsageMeter } from "@hex-core/components";

/** UsageMeter demo: within the limit, near it, and at it. */
export function UsageMeterDemo() {
	return (
		<div className="flex w-full max-w-md flex-col gap-8">
			<UsageMeter
				label="Spent this month"
				value={21.4}
				max={50}
				valueText="$21.40"
				maxText="$50.00"
				note="Saved 14 h of work"
			/>
			<UsageMeter label="This job" value={4.3} max={5} valueText="$4.30" maxText="$5.00" />
			<UsageMeter label="Seats" value={5} max={5} note="Remove a member to invite another" />
		</div>
	);
}
