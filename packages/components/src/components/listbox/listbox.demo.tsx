"use client";

import { Listbox, ListboxGroup, ListboxItem } from "@hex-core/components";

/**
 * Listbox demo: a grouped single-choice list beside a multiple-choice one.
 * @returns The demo
 */
export function ListboxDemo() {
	return (
		<div className="grid w-full max-w-lg gap-6 sm:grid-cols-2">
			<div className="grid content-start gap-2">
				<p id="listbox-demo-region" className="text-sm font-medium">
					Region
				</p>
				<Listbox aria-labelledby="listbox-demo-region" defaultValue="fra">
					<ListboxGroup label="Europe">
						<ListboxItem value="fra">Frankfurt</ListboxItem>
						<ListboxItem value="dub">Dublin</ListboxItem>
					</ListboxGroup>
					<ListboxGroup label="Americas">
						<ListboxItem value="iad">Virginia</ListboxItem>
						<ListboxItem value="gru" disabled>
							São Paulo
						</ListboxItem>
					</ListboxGroup>
				</Listbox>
			</div>
			<div className="grid content-start gap-2">
				<p id="listbox-demo-days" className="text-sm font-medium">
					Working days
				</p>
				<Listbox multiple aria-labelledby="listbox-demo-days" defaultValue={["mon", "tue", "thu"]}>
					<ListboxItem value="mon">Monday</ListboxItem>
					<ListboxItem value="tue">Tuesday</ListboxItem>
					<ListboxItem value="wed">Wednesday</ListboxItem>
					<ListboxItem value="thu">Thursday</ListboxItem>
					<ListboxItem value="fri">Friday</ListboxItem>
				</Listbox>
			</div>
		</div>
	);
}
