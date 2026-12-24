import { Meter } from "@hex-core/components";

/**
 * Three zones of one resource, and a plain count.
 * @returns The demo
 */
export function MeterDemo() {
	return (
		<div className="flex w-full max-w-sm flex-col gap-6">
			<Meter label="Memory" value={42} low={60} high={85} optimum={0} locale="en-US" />
			<Meter label="Disk usage" value={74} low={60} high={85} optimum={0} locale="en-US" />
			<Meter label="Error budget used" value={96} low={60} high={85} optimum={0} locale="en-US" />
			<Meter
				label="Seats used"
				value={18}
				max={25}
				format={{ style: "decimal" }}
				locale="en-US"
			/>
		</div>
	);
}
