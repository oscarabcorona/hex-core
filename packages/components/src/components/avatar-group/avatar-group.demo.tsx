import { Avatar, AvatarFallback, AvatarGroup } from "@hex-core/components";

const PEOPLE = [
	{ initials: "AL", name: "Ada Lovelace" },
	{ initials: "GH", name: "Grace Hopper" },
	{ initials: "KJ", name: "Katherine Johnson" },
	{ initials: "MH", name: "Margaret Hamilton" },
	{ initials: "RP", name: "Radia Perlman" },
];

/**
 * Every size, with and without a limit.
 * @returns The demo
 */
export function AvatarGroupDemo() {
	const avatars = PEOPLE.map((person) => (
		<Avatar key={person.name} role="img" aria-label={person.name}>
			<AvatarFallback>{person.initials}</AvatarFallback>
		</Avatar>
	));
	return (
		<div className="grid gap-6">
			<AvatarGroup label="Members" size="lg">
				{avatars}
			</AvatarGroup>
			<AvatarGroup label="Reviewers" max={3}>
				{avatars}
			</AvatarGroup>
			<AvatarGroup label="Followers" size="sm" max={4} total={48}>
				{avatars}
			</AvatarGroup>
		</div>
	);
}
