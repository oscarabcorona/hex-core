"use client";

import { useState } from "react";
import { Label, PhoneInput } from "@hex-core/components";

/**
 * Phone input with its E.164 value shown, a custom country list, and a disabled field.
 * @returns The demo.
 */
export function PhoneInputDemo() {
	const [phone, setPhone] = useState("+442079460958");

	return (
		<div className="grid w-full max-w-sm gap-4">
			<div className="grid gap-1.5">
				<Label htmlFor="phone-input-mobile">Mobile number</Label>
				<PhoneInput id="phone-input-mobile" value={phone} onValueChange={setPhone} />
				<p className="text-xs text-muted-foreground">Value: {phone || "empty"}</p>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="phone-input-custom">Only Fiji and New Zealand</Label>
				<PhoneInput
					id="phone-input-custom"
					countries={[
						{ code: "FJ", name: "Fiji", dialCode: "679" },
						{ code: "NZ", name: "New Zealand", dialCode: "64", trunkPrefix: "0" },
					]}
				/>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="phone-input-disabled">Disabled</Label>
				<PhoneInput id="phone-input-disabled" defaultValue="+14155550123" disabled />
			</div>
		</div>
	);
}
