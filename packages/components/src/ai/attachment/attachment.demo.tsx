"use client";

import { Attachment } from "@hex-core/components";
import { useState } from "react";

const PREVIEW =
	"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'%3E%3Crect width='80' height='80' fill='%23bfdbfe'/%3E%3Ccircle cx='58' cy='22' r='9' fill='%23fef3c7'/%3E%3Cpath d='M0 80l28-38 20 24 12-12 20 26z' fill='%233b82f6'/%3E%3C/svg%3E";

/** Files and an image in the states they have in a message draft. */
export function AttachmentDemo() {
	const [removed, setRemoved] = useState(false);
	return (
		<div className="flex w-full max-w-lg flex-col items-start gap-4">
			<Attachment
				file={{
					name: "design-spec.pdf",
					size: 248_512,
					type: "application/pdf",
				}}
			/>
			<Attachment
				file={{
					name: "report.csv",
					size: 12_400,
					type: "text/csv",
				}}
				progress={0.64}
			/>
			{removed ? null : (
				<Attachment
					file={{
						name: "screenshot.png",
						size: 184_320,
						type: "image/png",
						preview: PREVIEW,
					}}
					onRemove={() => setRemoved(true)}
				/>
			)}
		</div>
	);
}
