import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for QR Code. */
export const qrCodeSchema: ComponentSchemaDefinition = {
	name: "qr-code",
	displayName: "QR Code",
	category: "primitive",
	subcategory: "data-display",
	description: "QR code drawn as SVG on the server, with error-correction levels, a quiet zone and an optional center logo. Stays dark on light in dark mode, so it always scans.",
	props: [
		{
			name: "value",
			type: "string",
			required: true,
			description: "Text or URL to encode",
		},
		{
			name: "label",
			type: "string",
			required: false,
			default: "QR code",
			description: "Accessible name. Say what scanning does",
		},
		{
			name: "size",
			type: "number",
			required: false,
			default: 160,
			description: "Width and height in pixels; shrinks to fit a narrower parent",
		},
		{
			name: "level",
			type: "enum",
			required: false,
			default: "M",
			enumValues: ["L", "M", "Q", "H"],
			description: "Error-correction level. A logo raises it to H",
		},
		{
			name: "quietZone",
			type: "number",
			required: false,
			default: 4,
			description: "Empty border in modules. The standard asks for at least 4",
		},
		{
			name: "logo",
			type: "ReactNode",
			required: false,
			description: "Decorative logo in the center, over a cleared square",
		},
		{
			name: "errorText",
			type: "string",
			required: false,
			default: "This QR code could not be created.",
			description: "Shown when the value is empty or too long to encode",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the root element. Needs React 19.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra classes, merged with the defaults",
		},
	],
	variants: [
		{
			name: "level",
			description: "Share of the code that can be damaged and still scan",
			default: "M",
			values: [
				{
					value: "L",
					description: "Restores 7% damage",
					useWhen: "the code is shown on a screen and the value is long",
				},
				{
					value: "M",
					description: "Restores 15% damage",
					useWhen: "most codes, on screen or printed",
				},
				{
					value: "Q",
					description: "Restores 25% damage",
					useWhen: "the code is printed on something that gets handled",
				},
				{
					value: "H",
					description: "Restores 30% damage",
					useWhen: "the surface may get dirty or torn; a logo selects it by itself",
				},
			],
		},
	],
	slots: [
		{
			name: "logo",
			description: "Decorative logo in the center. Use a solid, simple shape",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["uqr", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["border", "muted-foreground"],
	examples: [
		{
			title: "Invite link",
			description: "A code that opens a page",
			code: '<QrCode value="https://example.com/join/design-team" label="QR code to join the design team" />',
			composition: ["share", "onboarding"],
		},
		{
			title: "With a logo",
			description: "The logo raises the level to H",
			code: '<QrCode\n  value="https://example.com/tickets/4021"\n  label="QR code for ticket 4021"\n  size={192}\n  logo={\n    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">\n      <path d="M12 1.5 21.1 6.75v10.5L12 22.5l-9.1-5.25V6.75z" />\n    </svg>\n  }\n/>',
			composition: ["share", "brand"],
		},
	],
	ai: {
		whenToUse: "Use to move a link or a short text from a screen or paper to a phone: joining a workspace, pairing a device, opening a ticket, setting up two-factor sign-in.",
		whenNotToUse: "Don't use as the only way to reach the target; people already on their phone cannot scan it. Show the link or the setup key as text as well.",
		commonMistakes: [
			"Recoloring the code to match a dark theme; many scanners reject light modules on a dark ground",
			"Setting quietZone to 0; scanners need the empty border to find the code",
			"Encoding a long URL with tracking parameters; the modules get small, so shorten it first",
			"Keeping the label as 'QR code'; say what it opens",
			"Putting a secret in a code on a shared screen; anyone in view can scan it",
		],
		antiPatterns: [
			{
				mistake: "Showing only the code on a page that is also opened on phones",
				insteadUse: "copy-button",
				why: "A phone cannot scan its own screen. Offer the same link to copy beside the code.",
			},
			{
				mistake: "Asking for a one-time code by QR",
				insteadUse: "input-otp",
				why: "The QR code sets up the authenticator once. The six digits are typed in InputOTP.",
			},
		],
		relatedComponents: ["copy-button", "input-otp", "card", "dialog"],
		accessibilityNotes: "Exposed as one image with a name that says what scanning does. The logo is decorative and is not announced. Always show the target as text or a link too, because a code cannot be used without a camera. Colors do not follow the theme or forced-colors mode, since an inverted code may not scan.",
	},
	tags: ["qr", "barcode", "scan", "share", "link", "two-factor"],
};
