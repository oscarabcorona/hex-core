import { Status } from "@hex-core/components";

/**
 * The four states, then custom labels at the small size.
 * @returns The demo
 */
export function StatusDemo() {
	return (
		<div className="grid w-full max-w-sm gap-6">
			<div className="flex flex-wrap gap-5">
				<Status status="online" />
				<Status status="away" />
				<Status status="busy" />
				<Status status="offline" />
			</div>
			<div className="grid gap-2 rounded-md border p-4">
				<Status status="online" size="sm">API: working</Status>
				<Status status="away" size="sm">Email: delayed</Status>
				<Status status="busy" size="sm">Search: down</Status>
			</div>
		</div>
	);
}
