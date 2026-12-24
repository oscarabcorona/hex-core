import { Label, NumberField } from "@hex-core/components";

/**
 * Number field states: bounded, currency, percent, without steppers, invalid and disabled.
 * @returns The demo.
 */
export function NumberFieldDemo() {
	return (
		<div className="grid w-full max-w-xs gap-4">
			<div className="grid gap-1.5">
				<Label htmlFor="number-field-seats">Seats</Label>
				<NumberField id="number-field-seats" min={1} max={50} defaultValue={5} />
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="number-field-budget">Budget</Label>
				<NumberField
					id="number-field-budget"
					locale="en-US"
					formatOptions={{ style: "currency", currency: "USD" }}
					step={50}
					defaultValue={1200}
				/>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="number-field-tax">Tax rate, no buttons</Label>
				<NumberField
					id="number-field-tax"
					locale="en-US"
					formatOptions={{ style: "percent", maximumFractionDigits: 1 }}
					step={0.01}
					defaultValue={0.075}
					hideSteppers
				/>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="number-field-invalid">Invalid</Label>
				<NumberField id="number-field-invalid" defaultValue={0} aria-invalid />
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="number-field-disabled">Disabled</Label>
				<NumberField id="number-field-disabled" defaultValue={3} disabled />
			</div>
		</div>
	);
}
