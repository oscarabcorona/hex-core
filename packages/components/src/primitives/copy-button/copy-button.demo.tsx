"use client";

import { CopyButton } from "@hex-core/components";

const COMMAND = "pnpm dlx @hex-core/cli add button";

/**
 * Icon-only and labeled copy buttons.
 * @returns The demo
 */
export function CopyButtonDemo() {
	return (
		<div className="flex w-full max-w-md flex-col gap-4">
			<div className="flex items-center justify-between gap-2 rounded-md border border-border bg-background ps-3 shadow-sm">
				<code className="truncate font-mono text-sm">{COMMAND}</code>
				<CopyButton value={COMMAND} label="Copy install command" />
			</div>
			<div className="flex flex-wrap items-center gap-2">
				<CopyButton value="https://example.com/invite/7f3a" variant="outline">
					Copy invite link
				</CopyButton>
				<CopyButton value="INV-2026-0042" variant="secondary" size="sm">
					Copy invoice number
				</CopyButton>
				<CopyButton value="" variant="outline" disabled>
					Nothing to copy
				</CopyButton>
			</div>
		</div>
	);
}
