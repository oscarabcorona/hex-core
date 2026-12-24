import {
	Avatar,
	AvatarFallback,
	Button,
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemLink,
	ItemMedia,
	ItemTitle,
} from "@hex-core/components";

/**
 * Linked rows with their own actions, and a single outlined setting.
 * @returns The demo
 */
export function ItemDemo() {
	return (
		<div className="grid w-full max-w-lg gap-8">
			<ItemGroup divided aria-label="Members">
				<Item>
					<ItemMedia>
						<Avatar>
							<AvatarFallback>AL</AvatarFallback>
						</Avatar>
					</ItemMedia>
					<ItemContent>
						<ItemTitle>
							<ItemLink href="#ada">Ada Lovelace</ItemLink>
						</ItemTitle>
						<ItemDescription>Owner, joined in March</ItemDescription>
					</ItemContent>
					<ItemActions>
						<Button variant="outline" size="sm" aria-label="Message Ada Lovelace">
							Message
						</Button>
					</ItemActions>
				</Item>
				<Item>
					<ItemMedia>
						<Avatar>
							<AvatarFallback>GH</AvatarFallback>
						</Avatar>
					</ItemMedia>
					<ItemContent>
						<ItemTitle>
							<ItemLink href="#grace">Grace Hopper</ItemLink>
						</ItemTitle>
						<ItemDescription>Editor, joined in April</ItemDescription>
					</ItemContent>
					<ItemActions>
						<Button variant="outline" size="sm" aria-label="Message Grace Hopper">
							Message
						</Button>
					</ItemActions>
				</Item>
			</ItemGroup>
			<Item variant="outline">
				<ItemMedia variant="icon">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
						<path d="M4 6h16v12H4zM4 7l8 6 8-6" />
					</svg>
				</ItemMedia>
				<ItemContent>
					<ItemTitle>Email address</ItemTitle>
					<ItemDescription>ana@example.com</ItemDescription>
				</ItemContent>
				<ItemActions>
					<Button variant="outline" size="sm">
						Change
					</Button>
				</ItemActions>
			</Item>
		</div>
	);
}
