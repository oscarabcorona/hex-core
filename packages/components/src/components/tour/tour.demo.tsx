"use client";

import { useRef, useState } from "react";
import { Button, Input, Tour } from "@hex-core/components";

/**
 * Tour demo: a three-step walk through a small order toolbar.
 * @returns The demo.
 */
export function TourDemo() {
	const [open, setOpen] = useState(false);
	const search = useRef<HTMLInputElement>(null);
	const create = useRef<HTMLButtonElement>(null);

	return (
		<div className="flex w-full max-w-md flex-col items-start gap-4">
			<div className="flex w-full items-center gap-2">
				<Input ref={search} aria-label="Search orders" placeholder="Search orders" />
				<Button ref={create}>New order</Button>
			</div>
			<Button variant="outline" onClick={() => setOpen(true)}>
				Start tour
			</Button>
			<Tour
				open={open}
				onOpenChange={setOpen}
				steps={[
					{ title: "Welcome to Orders", content: "Two quick stops and you are ready." },
					{ target: search, title: "Search", content: "Find any order by number or customer." },
					{ target: create, title: "Create", content: "Start a new order from here.", side: "end" },
				]}
			/>
		</div>
	);
}
