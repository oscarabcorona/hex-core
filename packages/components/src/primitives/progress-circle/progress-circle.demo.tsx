import { ProgressCircle } from "@hex-core/components";

/**
 * Ring, gauge and indeterminate progress.
 * @returns The demo
 */
export function ProgressCircleDemo() {
	return (
		<div className="flex flex-wrap items-end justify-center gap-8">
			<ProgressCircle value={25} size="sm" label="Upload" />
			<ProgressCircle value={72} size="lg" label="Storage migration">
				72%
			</ProgressCircle>
			<ProgressCircle
				value={6}
				max={8}
				size="xl"
				shape="semicircle"
				label="Onboarding steps"
				valueText="6 of 8 steps"
			>
				6/8
			</ProgressCircle>
			<ProgressCircle size="md" label="Syncing" />
		</div>
	);
}
