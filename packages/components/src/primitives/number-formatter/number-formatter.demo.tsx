import { NumberFormatter } from "@hex-core/components";

/**
 * Each format beside its name.
 * @returns The demo
 */
export function NumberFormatterDemo() {
	return (
		<dl className="grid w-full max-w-sm grid-cols-2 gap-x-6 gap-y-3 text-sm">
			<dt className="text-muted-foreground">Number</dt>
			<dd className="text-end">
				<NumberFormatter value={1284930} />
			</dd>
			<dt className="text-muted-foreground">Currency, German</dt>
			<dd className="text-end">
				<NumberFormatter value={1249.5} format="currency" currency="EUR" locale="de-DE" />
			</dd>
			<dt className="text-muted-foreground">Percent change</dt>
			<dd className="text-end">
				<NumberFormatter value={0.0834} format="percent" maximumFractionDigits={1} signDisplay="exceptZero" />
			</dd>
			<dt className="text-muted-foreground">Compact</dt>
			<dd className="text-end">
				<NumberFormatter value={1284930} format="compact" />
			</dd>
			<dt className="text-muted-foreground">Unit</dt>
			<dd className="text-end">
				<NumberFormatter value={42.2} format="unit" unit="kilometer" />
			</dd>
			<dt className="text-muted-foreground">Bytes</dt>
			<dd className="text-end">
				<NumberFormatter value={1536000} format="bytes" />
			</dd>
			<dt className="text-muted-foreground">Missing</dt>
			<dd className="text-end">
				<NumberFormatter value={null} fallback="Not available" />
			</dd>
		</dl>
	);
}
