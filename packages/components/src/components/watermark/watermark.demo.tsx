import { Watermark } from "@hex-core/components";

/**
 * A mark over a draft, and a fainter two-line mark behind text.
 * @returns The demo
 */
export function WatermarkDemo() {
	return (
		<div className="grid w-full max-w-lg gap-6">
			<Watermark text="Draft" className="rounded-md border">
				<div className="grid gap-2 p-6">
					<h3 className="text-lg font-semibold">Service agreement (draft)</h3>
					<p className="text-sm">This version has not been approved. Terms may change before it is signed.</p>
					<p className="text-sm">Send comments to the legal team by Friday.</p>
				</div>
			</Watermark>
			<Watermark
				text={["ana@example.com", "2026-03-04"]}
				placement="behind"
				intensity="subtle"
				className="rounded-md border"
			>
				<div className="grid gap-2 p-6 text-sm">
					<p>Quarterly results are confidential until they are published on 12 March.</p>
					<p>Your email address is shown on this page to discourage sharing it.</p>
				</div>
			</Watermark>
		</div>
	);
}
