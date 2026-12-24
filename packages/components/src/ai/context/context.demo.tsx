import { ContextMeter } from "@hex-core/components";

/**
 * Demo: the levels of the meter, and one with parts and cost.
 * @returns Five meters.
 */
export function ContextDemo() {
	return (
		<div className="flex w-full max-w-md flex-col gap-8">
			<ContextMeter
				used={84_200}
				max={200_000}
				cost={0.4213}
				segments={[
					{ id: "system", label: "System prompt", tokens: 6_200 },
					{ id: "tools", label: "Tools", tokens: 14_000 },
					{ id: "files", label: "Files", tokens: 38_000 },
					{ id: "messages", label: "Messages", tokens: 26_000 },
				]}
			/>
			<ContextMeter used={47_000} max={200_000} />
			<ContextMeter used={160_000} max={200_000} />
			<ContextMeter used={190_000} max={200_000} />
			<ContextMeter used={212_000} max={200_000} />
		</div>
	);
}
