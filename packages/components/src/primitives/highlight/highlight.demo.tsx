import { Highlight } from "@hex-core/components";

/**
 * Search results with one term, then several terms that contain symbols.
 * @returns The demo
 */
export function HighlightDemo() {
	return (
		<div className="grid w-full max-w-md gap-6 text-sm">
			<div>
				<p className="mb-2 text-xs font-medium text-muted-foreground">Results for &quot;invoice&quot;</p>
				<ul className="grid gap-2">
					<li>
						<Highlight query="invoice">Invoice 204 replaces the invoice sent in March.</Highlight>
					</li>
					<li>
						<Highlight query="invoice">How to change the address on an invoice</Highlight>
					</li>
				</ul>
			</div>
			<div>
				<p className="mb-2 text-xs font-medium text-muted-foreground">Results for C++ and (beta)</p>
				<Highlight query={["C++", "(beta)"]}>C++ support (beta) is available on every plan.</Highlight>
			</div>
		</div>
	);
}
