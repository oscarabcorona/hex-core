import { Link } from "@hex-core/components";

/**
 * Links in a sentence, opening a new tab, and in the quieter styles.
 * @returns The demo
 */
export function LinkDemo() {
	return (
		<div className="grid w-full max-w-md gap-4 text-sm">
			<p>
				Read the <Link href="#install">installation guide</Link> before you upgrade, or check the{" "}
				<Link href="https://www.w3.org/WAI/" external>
					accessibility guidelines
				</Link>
				.
			</p>
			<p>
				<Link href="#settings" variant="subtle">
					Settings
				</Link>
			</p>
			<p>
				<Link href="#privacy" variant="muted">
					Privacy policy
				</Link>
			</p>
		</div>
	);
}
