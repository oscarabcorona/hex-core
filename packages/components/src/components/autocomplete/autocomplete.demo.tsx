import { Autocomplete, Label } from "@hex-core/components";

/**
 * Autocomplete over cities, over entries with descriptions, and disabled.
 * @returns The demo.
 */
export function AutocompleteDemo() {
	return (
		<div className="grid w-full max-w-sm gap-4">
			<div className="grid gap-1.5">
				<Label htmlFor="autocomplete-city">City</Label>
				<Autocomplete
					id="autocomplete-city"
					placeholder="Type a city"
					suggestions={["Lima", "Lisbon", "London", "Los Angeles", "Oslo"]}
				/>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="autocomplete-airport">Airport</Label>
				<Autocomplete
					id="autocomplete-airport"
					openOnClick
					defaultValue="LHR"
					emptyText="No airport with that code"
					suggestions={[
						{ value: "LHR", description: "London Heathrow" },
						{ value: "LGW", description: "London Gatwick" },
						{ value: "LIS", description: "Lisbon" },
						{ value: "LCY", description: "London City, closed today", disabled: true },
					]}
				/>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="autocomplete-disabled">Disabled</Label>
				<Autocomplete id="autocomplete-disabled" suggestions={[]} defaultValue="Oslo" disabled />
			</div>
		</div>
	);
}
