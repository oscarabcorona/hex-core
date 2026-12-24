import { Button, VisuallyHidden } from "@hex-core/components";

/**
 * VisuallyHidden demo: an icon button named by hidden text, and hidden context in a link.
 * @returns The demo.
 */
export function VisuallyHiddenDemo() {
	return (
		<div className="flex flex-col items-start gap-4">
			<Button variant="outline" size="icon">
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="2"
					aria-hidden="true"
				>
					<path
						d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</svg>
				<VisuallyHidden>Delete invoice</VisuallyHidden>
			</Button>
			<p className="text-sm text-foreground">
				3 new
				<VisuallyHidden> messages in the support inbox</VisuallyHidden>
			</p>
		</div>
	);
}
