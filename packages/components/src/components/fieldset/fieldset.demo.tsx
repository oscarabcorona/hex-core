import {
	Field,
	FieldControl,
	FieldLabel,
	Fieldset,
	FieldsetDescription,
	FieldsetLegend,
} from "@hex-core/components";

/**
 * An address fieldset, and one that is disabled as a whole.
 * @returns The demo.
 */
export function FieldsetDemo() {
	return (
		<div className="grid w-full max-w-sm gap-8">
			<Fieldset>
				<FieldsetLegend>Billing address</FieldsetLegend>
				<FieldsetDescription>It must match your card statement.</FieldsetDescription>
				<Field name="street">
					<FieldLabel>Street</FieldLabel>
					<FieldControl defaultValue="12 Harbour Road" />
				</Field>
				<div className="grid grid-cols-2 gap-3">
					<Field name="city">
						<FieldLabel>City</FieldLabel>
						<FieldControl defaultValue="Bristol" />
					</Field>
					<Field name="postcode">
						<FieldLabel>Postcode</FieldLabel>
						<FieldControl defaultValue="BS1 4DJ" />
					</Field>
				</div>
			</Fieldset>
			<Fieldset disabled>
				<FieldsetLegend>Shipping address</FieldsetLegend>
				<Field name="shipping-street">
					<FieldLabel>Street</FieldLabel>
					<FieldControl placeholder="Same as billing" />
				</Field>
			</Fieldset>
		</div>
	);
}
