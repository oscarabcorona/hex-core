import { Heading, Lead, Muted, Prose, Text } from "@hex-core/components";

/**
 * A page introduction, a heading whose size differs from its level, and rich content.
 * @returns The demo
 */
export function TypographyDemo() {
	return (
		<div className="grid w-full max-w-xl gap-8">
			<div className="grid gap-3">
				<Heading level={2} size="2xl">Backups</Heading>
				<Lead>Every project is saved once an hour and kept for thirty days.</Lead>
				<Text>Restoring replaces the current files. Export a copy first if you may need them.</Text>
				<Muted>Last updated 4 March 2026</Muted>
			</div>
			<div className="grid gap-1 rounded-md border p-4">
				<Heading level={3} size="sm">Billing</Heading>
				<Text size="sm" tone="muted">Invoices are sent on the first of the month.</Text>
			</div>
			<Prose>
				<h3>Before you start</h3>
				<p>
					You need an account and a <a href="#keys">project key</a>.
				</p>
				<ul>
					<li>Install the package</li>
					<li>
						Set the <code>API_KEY</code> variable
					</li>
				</ul>
				<blockquote>Keys are shown once. Store them safely.</blockquote>
			</Prose>
		</div>
	);
}
