import { QrCode } from "@hex-core/components";

/**
 * A plain code and one with a logo.
 * @returns The demo
 */
export function QrCodeDemo() {
	return (
		<div className="flex flex-wrap items-center justify-center gap-8">
			<QrCode
				value="https://example.com/join/design-team"
				label="QR code to join the design team"
			/>
			<QrCode
				value="https://example.com/tickets/4021"
				label="QR code for ticket 4021"
				size={192}
				logo={
					<svg viewBox="0 0 24 24" fill="currentColor" className="size-full" aria-hidden="true">
						<path d="M12 1.5 21.1 6.75v10.5L12 22.5l-9.1-5.25V6.75z" />
					</svg>
				}
			/>
		</div>
	);
}
