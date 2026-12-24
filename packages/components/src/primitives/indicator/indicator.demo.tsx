import { Avatar, AvatarFallback, Button, Indicator } from "@hex-core/components";

/**
 * Counts on buttons, a dot on an avatar, and a pulsing dot.
 * @returns The demo
 */
export function IndicatorDemo() {
	return (
		<div className="flex w-full flex-wrap items-center justify-center gap-8 p-4">
			<Indicator count={4} label="4 unread messages">
				<Button variant="outline">Inbox</Button>
			</Indicator>
			<Indicator count={120} tone="neutral" label="120 items">
				<Button variant="outline">Archive</Button>
			</Indicator>
			<Indicator overlap="circle" placement="bottom-end" tone="primary" label="New member">
				<Avatar>
					<AvatarFallback>AL</AvatarFallback>
				</Avatar>
			</Indicator>
			<Indicator processing tone="primary" label="Deployment in progress">
				<div className="rounded-md border px-3 py-2 text-sm">Production</div>
			</Indicator>
		</div>
	);
}
