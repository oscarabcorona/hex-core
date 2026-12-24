import { BasicSelect, Label } from "@hex-core/components";

/**
 * Native selects: placeholder, grouped options, invalid and disabled.
 * @returns The demo.
 */
export function BasicSelectDemo() {
	return (
		<div className="grid w-full max-w-xs gap-4">
			<div className="grid gap-1.5">
				<Label htmlFor="basic-select-plan">Plan</Label>
				<BasicSelect id="basic-select-plan" placeholder="Choose a plan">
					<option value="free">Free</option>
					<option value="pro">Pro</option>
					<option value="team">Team</option>
				</BasicSelect>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="basic-select-zone">Time zone</Label>
				<BasicSelect id="basic-select-zone" defaultValue="lima">
					<option value="utc">UTC</option>
					<optgroup label="Americas">
						<option value="lima">Lima</option>
						<option value="toronto">Toronto</option>
					</optgroup>
					<optgroup label="Europe">
						<option value="madrid">Madrid</option>
					</optgroup>
				</BasicSelect>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="basic-select-invalid">Invalid</Label>
				<BasicSelect id="basic-select-invalid" placeholder="Required" aria-invalid>
					<option value="yes">Yes</option>
				</BasicSelect>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="basic-select-disabled">Disabled</Label>
				<BasicSelect id="basic-select-disabled" disabled>
					<option value="locked">Locked</option>
				</BasicSelect>
			</div>
		</div>
	);
}
