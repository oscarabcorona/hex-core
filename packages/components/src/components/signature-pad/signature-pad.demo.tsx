"use client";

import * as React from "react";
import {
	Button,
	type Signature,
	SignaturePad,
	isSignatureStale,
	signatureToPng,
	signatureToSvg,
} from "@hex-core/components";

/**
 * Hand a file to the user.
 * @param file - What to save
 * @param name - Its file name
 */
function save(file: Blob, name: string) {
	const url = URL.createObjectURL(file);
	const link = document.createElement("a");
	link.href = url;
	link.download = name;
	link.click();
	URL.revokeObjectURL(url);
}

/**
 * SignaturePad demo: a signature that belongs to a total. Sign, then change
 * the total to see that it must be signed again.
 * @returns The demo.
 */
export function SignaturePadDemo() {
	const [total, setTotal] = React.useState(120);
	const [signature, setSignature] = React.useState<Signature | null>(null);
	const usable = signature && !isSignatureStale(signature, total) ? signature : null;
	return (
		<div className="grid w-full max-w-md gap-4">
			<div className="flex items-center justify-between text-sm">
				<span>Total: {total}</span>
				<Button size="sm" variant="outline" onClick={() => setTotal((now) => now + 10)}>
					Add 10
				</Button>
			</div>
			<SignaturePad value={signature} onValueChange={setSignature} signedFor={total} />
			<div className="flex gap-2">
				<Button
					size="sm"
					variant="outline"
					disabled={!usable}
					onClick={() => {
						if (usable) save(new Blob([signatureToSvg(usable)], { type: "image/svg+xml" }), "signature.svg");
					}}
				>
					Save SVG
				</Button>
				<Button
					size="sm"
					variant="outline"
					disabled={!usable}
					onClick={async () => {
						if (usable) save(await signatureToPng(usable), "signature.png");
					}}
				>
					Save PNG
				</Button>
			</div>
		</div>
	);
}
