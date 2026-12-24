import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
	InputGroupText,
	InputGroupTextarea,
} from "@hex-core/components";

/**
 * Input groups with a prefix, a unit, a button, a textarea footer, and error and disabled states.
 * @returns The demo.
 */
export function InputGroupDemo() {
	return (
		<div className="grid w-full max-w-sm gap-4">
			<InputGroup>
				<InputGroupAddon>
					<InputGroupText id="input-group-scheme">https://</InputGroupText>
				</InputGroupAddon>
				<InputGroupInput
					aria-label="Site address"
					aria-describedby="input-group-scheme"
					placeholder="example.com"
				/>
			</InputGroup>
			<InputGroup>
				<InputGroupInput aria-label="Weight" inputMode="decimal" defaultValue="12.5" />
				<InputGroupAddon align="end">
					<InputGroupText>kg</InputGroupText>
				</InputGroupAddon>
			</InputGroup>
			<InputGroup>
				<InputGroupInput
					aria-label="Invite link"
					readOnly
					defaultValue="https://example.com/i/8Fq2"
				/>
				<InputGroupAddon align="end">
					<InputGroupButton>Copy</InputGroupButton>
				</InputGroupAddon>
			</InputGroup>
			<InputGroup>
				<InputGroupTextarea aria-label="Reply" placeholder="Write a reply" />
				<InputGroupAddon align="block-end">
					<InputGroupText>Markdown is supported</InputGroupText>
					<InputGroupButton variant="default" className="ms-auto">
						Send
					</InputGroupButton>
				</InputGroupAddon>
			</InputGroup>
			<InputGroup>
				<InputGroupAddon>
					<InputGroupText>$</InputGroupText>
				</InputGroupAddon>
				<InputGroupInput aria-label="Invalid amount" aria-invalid defaultValue="twelve" />
			</InputGroup>
			<InputGroup>
				<InputGroupAddon>
					<InputGroupText>$</InputGroupText>
				</InputGroupAddon>
				<InputGroupInput aria-label="Disabled amount" disabled defaultValue="40" />
			</InputGroup>
		</div>
	);
}
