import { Editable } from "@hex-core/components";

/**
 * Editable text: a title, an empty value, one that discards on blur, and disabled.
 * @returns The demo.
 */
export function EditableDemo() {
	return (
		<div className="grid w-full max-w-sm gap-3">
			<Editable
				label="Project name"
				defaultValue="Atlas migration"
				required
				textClassName="text-lg font-semibold"
			/>
			<Editable label="Summary" placeholder="Add a summary" />
			<Editable label="Budget code" defaultValue="FIN-204" blurBehavior="cancel" />
			<Editable label="Owner" defaultValue="Assigned by admin" disabled />
		</div>
	);
}
