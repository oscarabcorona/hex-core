import { Marker, Message } from "@hex-core/components";

/**
 * Demo: markers between the messages of one conversation.
 * @returns A short conversation with markers.
 */
export function MarkerDemo() {
	return (
		<div className="flex w-full max-w-lg flex-col gap-2">
			<Marker dateTime="2026-03-14">Saturday, March 14</Marker>
			<Message role="user">Summarize the vendor contract.</Message>
			<Marker tone="info">Model changed to Large</Marker>
			<Message role="assistant">It renews every 12 months, with 60 days of notice to cancel.</Message>
			<Marker tone="success">Memory updated</Marker>
			<Marker variant="note">Context compacted. The first 42 messages are now a summary.</Marker>
			<Marker variant="note" tone="warning">You have 3 messages left until 6:00 PM.</Marker>
			<Marker variant="note" tone="error">The connection was lost. Your last message was not sent.</Marker>
		</div>
	);
}
