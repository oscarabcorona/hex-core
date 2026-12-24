import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const imageSchema: ComponentSchemaDefinition = {
	name: "image",
	displayName: "Image",
	description:
		"An image that reserves its space, shows a placeholder while loading and a fallback when it fails. Also detects images that finished or failed before the page hydrated.",
	category: "primitive",
	subcategory: "display",
	props: [
		{ name: "src", type: "string", required: false, description: "Image URL. The fallback shows when it is missing." },
		{ name: "srcSet", type: "string", required: false, description: "Responsive sources, as on a native img." },
		{ name: "alt", type: "string", required: true, description: "Text alternative. Pass an empty string only for decoration." },
		{ name: "ratio", type: "number", required: false, description: "Width divided by height, such as 16 / 9. Reserves the space and crops by the fit mode." },
		{ name: "fit", type: "enum", required: false, default: "cover", description: "How the image fills its frame.", enumValues: ["cover", "contain", "fill", "none", "scale-down"] },
		{ name: "placeholder", type: "ReactNode", required: false, description: "Shown behind the image until it loads. Pass null for none. Defaults to a pulsing block." },
		{ name: "fallback", type: "ReactNode", required: false, description: "Shown when the image is missing or fails. Defaults to a picture icon." },
		{ name: "loading", type: "enum", required: false, description: "Native loading hint. Use lazy for images below the fold.", enumValues: ["eager", "lazy"] },
		{ name: "onLoad", type: "function", required: false, description: "Called when the load event fires after hydration. Signature: (event) => void." },
		{ name: "onError", type: "function", required: false, description: "Called when the error event fires after hydration. Signature: (event) => void." },
		{ name: "className", type: "string", required: false, description: "Classes for the frame: size, radius, border." },
		{ name: "imgClassName", type: "string", required: false, description: "Classes for the img element itself." },
		{ name: "ref", type: "object", required: false, description: "Ref to the img element; null while the fallback shows. Needs React 19." },
	],
	variants: [
		{
			name: "fit",
			description: "How the image fills a frame of a different shape.",
			values: [
				{ value: "cover", description: "Fills the frame and crops the overflow.", useWhen: "photos and thumbnails where the edges can be lost" },
				{ value: "contain", description: "Shows the whole image with empty space around it.", useWhen: "logos, diagrams and product shots that must not be cropped" },
				{ value: "fill", description: "Stretches to the frame.", useWhen: "abstract textures where distortion does not show" },
				{ value: "none", description: "Keeps the natural size and crops around the center.", useWhen: "pixel-exact images such as icons and sprites" },
				{ value: "scale-down", description: "Like contain, but never enlarges.", useWhen: "uploads of unknown size that would blur if enlarged" },
			],
			default: "cover",
		},
	],
	slots: [
		{ name: "placeholder", description: "Content behind the image while it loads.", required: false, acceptedTypes: ["ReactNode"] },
		{ name: "fallback", description: "Content shown when the image cannot load.", required: false, acceptedTypes: ["ReactNode"] },
	],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["muted", "muted-foreground"],
	examples: [
		{
			title: "Fixed ratio",
			description: "Space is reserved, so the page does not jump",
			code: '<Image\n  className="w-full max-w-sm"\n  ratio={16 / 9}\n  alt="Two hills under a clear sky"\n  src="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 160 90\'%3E%3Crect width=\'160\' height=\'90\' fill=\'lightsteelblue\'/%3E%3Cpath d=\'M0 90 50 40l40 35 25-20 45 35z\' fill=\'slategray\'/%3E%3C/svg%3E"\n/>',
			composition: ["media", "card"],
		},
		{
			title: "Custom fallback",
			description: "Words instead of a picture when there is no image",
			code: '<Image\n  className="w-64"\n  ratio={4 / 3}\n  alt="Product photo"\n  fallback={<span>No photo yet</span>}\n/>',
			composition: ["media", "catalog", "empty-state"],
		},
	],
	ai: {
		whenToUse:
			"Use for content images whose URL may be slow, missing or broken: product photos, article covers, user uploads. Set a ratio so the layout does not shift.",
		whenNotToUse:
			"Don't use for a person's picture (use avatar). Don't use for video or embeds that only need a shape (use aspect-ratio). If your framework has an image optimizer, prefer it for large local photos.",
		commonMistakes: [
			"Writing the file name or \"image of\" in alt instead of what the picture shows",
			"Leaving out ratio, width and height, so the page jumps when the image arrives",
			"Lazy loading the main image at the top of the page, which delays it",
			"Sizing with imgClassName instead of className: the frame controls the size",
		],
		antiPatterns: [
			{ mistake: "Making a round profile picture with initials as the fallback", insteadUse: "avatar", why: "Avatar already has the shape, sizes and initials fallback, and works in avatar groups." },
			{ mistake: "Using Image with no source as a loading block", insteadUse: "skeleton", why: "A missing source shows the failed state and announces the alt text; Skeleton means still loading." },
		],
		relatedComponents: ["avatar", "aspect-ratio", "skeleton"],
		accessibilityNotes:
			"alt is required by the type. The fallback keeps the alt text as the name of an element with role='img', so nothing is lost when the file fails; text inside a custom fallback is not read separately. An empty alt hides both the image and its fallback. The pulse stops when reduced motion is preferred.",
	},
	tags: ["image", "img", "picture", "photo", "fallback", "placeholder", "aspect-ratio"],
};
