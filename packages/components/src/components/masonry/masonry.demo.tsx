import { Masonry, MasonryItem } from "@hex-core/components";

const NOTES = [
	{ title: "Kickoff", body: "Agree on scope, owners and the first milestone." },
	{
		title: "Research",
		body: "Talk to five customers who left in the last quarter. Ask what they tried next, what was missing, and what would bring them back.",
	},
	{ title: "Copy", body: "Shorten the signup page." },
	{
		title: "Design review",
		body: "Compare both navigation options on a small phone. Check contrast in dark mode and the order of focus.",
	},
	{ title: "Launch", body: "Tuesday, 9:00. Support has the answers ready." },
	{ title: "Follow-up", body: "Read every reply in the first week and tag it by theme." },
];

/**
 * Notes of different lengths packed into responsive columns.
 * @returns The demo
 */
export function MasonryDemo() {
	return (
		<Masonry columns={{ base: 1, sm: 2, lg: 3 }} className="w-full max-w-3xl" aria-label="Notes">
			{NOTES.map((note) => (
				<MasonryItem key={note.title}>
					<article className="rounded-md border border-border bg-card p-4 text-card-foreground shadow-sm">
						<h3 className="mb-1 text-sm font-semibold">{note.title}</h3>
						<p className="text-sm text-muted-foreground">{note.body}</p>
					</article>
				</MasonryItem>
			))}
		</Masonry>
	);
}
