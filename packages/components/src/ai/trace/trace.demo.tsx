import { Trace } from "@hex-core/components";

/**
 * Demo: a finished support run with a failed call and its retry.
 * @returns One trace.
 */
export function TraceDemo() {
	return (
		<Trace
			className="w-full max-w-2xl"
			label="Answer ticket #4821"
			spans={[
				{
					id: "run",
					name: "support-agent",
					kind: "agent",
					startMs: 0,
					durationMs: 6400,
					children: [
						{ id: "route", name: "Classify request", kind: "model", startMs: 80, durationMs: 620, detail: "412 tokens in, 9 out" },
						{
							id: "gather",
							name: "Gather context",
							startMs: 700,
							durationMs: 2700,
							children: [
								{ id: "docs", name: "searchDocs", kind: "retrieval", startMs: 720, durationMs: 480, detail: "6 passages from 3 documents" },
								{
									id: "order",
									name: "getOrder",
									kind: "tool",
									state: "error",
									startMs: 760,
									durationMs: 1500,
									detail: "Timed out after 1.5s, retried once",
								},
								{ id: "order-retry", name: "getOrder", kind: "tool", startMs: 2300, durationMs: 1060 },
							],
						},
						{ id: "draft", name: "Draft answer", kind: "model", startMs: 3420, durationMs: 2900, detail: "3,120 tokens in, 284 out" },
					],
				},
			]}
		/>
	);
}
