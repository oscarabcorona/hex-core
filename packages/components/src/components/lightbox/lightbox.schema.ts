import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for Lightbox. */
export const lightboxSchema: ComponentSchemaDefinition = {
	name: "lightbox",
	displayName: "Lightbox",
	category: "component",
	subcategory: "overlay",
	description: "Full-screen image viewer on Dialog, with previous and next, captions, thumbnails, zoom, swipe and full keyboard control.",
	props: [
		{
			name: "images",
			type: "object",
			required: true,
			description: "Array of { src, alt, caption?, thumbnail? }, in order",
		},
		{
			name: "open",
			type: "boolean",
			required: false,
			description: "Controlled open state",
		},
		{
			name: "defaultOpen",
			type: "boolean",
			required: false,
			default: false,
			description: "Initial open state when uncontrolled",
		},
		{
			name: "onOpenChange",
			type: "function",
			required: false,
			description: "Called with the next open state: (open: boolean) => void",
		},
		{
			name: "index",
			type: "number",
			required: false,
			description: "Controlled position, counted from zero",
		},
		{
			name: "defaultIndex",
			type: "number",
			required: false,
			default: 0,
			description: "Initial position when uncontrolled",
		},
		{
			name: "onIndexChange",
			type: "function",
			required: false,
			description: "Called with the next position: (index: number) => void",
		},
		{
			name: "loop",
			type: "boolean",
			required: false,
			default: false,
			description: "Wraps from the last image to the first",
		},
		{
			name: "showThumbnails",
			type: "boolean",
			required: false,
			default: true,
			description: "Shows the thumbnail row when there are two images or more",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description: "Interface text to replace, for translation: { title, close, previous, next, zoomIn, zoomOut, zoomedImage, thumbnails, position }",
		},
		{
			name: "children",
			type: "ReactNode",
			required: false,
			description: "Page content that holds the triggers",
		},
		{
			name: "LightboxTrigger.index",
			type: "number",
			required: true,
			description: "Position of the image a trigger opens",
		},
		{
			name: "LightboxTrigger.className",
			type: "string",
			required: false,
			description: "Extra classes on the trigger button",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "LightboxTrigger only. Ref to the button. Needs React 19.",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description: "Page content with one LightboxTrigger per image",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "LightboxTrigger",
			description: "Button that opens the viewer at one image. Shows the thumbnail unless it has children",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["@radix-ui/react-dialog", "clsx", "tailwind-merge"],
		internal: ["lib/utils", "components/dialog/dialog", "primitives/button/button"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"background",
		"foreground",
		"muted-foreground",
		"accent",
		"accent-foreground",
		"input",
		"ring",
	],
	examples: [
		{
			title: "Photo grid",
			description: "Each thumbnail opens the viewer",
			code: '<Lightbox\n  images={[\n    { src: "/photos/kitchen.jpg", alt: "Kitchen with an oak table", caption: "Renovated in 2024." },\n    { src: "/photos/garden.jpg", alt: "Garden with a stone path" },\n  ]}\n>\n  <div className="grid grid-cols-2 gap-3">\n    <LightboxTrigger index={0} className="aspect-video" />\n    <LightboxTrigger index={1} className="aspect-video" />\n  </div>\n</Lightbox>',
			composition: ["gallery", "grid"],
		},
		{
			title: "Text trigger",
			description: "One button for the whole set",
			code: '<Lightbox\n  loop\n  images={[\n    { src: "/photos/front.jpg", alt: "Front of the house" },\n    { src: "/photos/back.jpg", alt: "Back of the house" },\n  ]}\n>\n  <LightboxTrigger index={0} className="px-3 py-2 text-sm underline">\n    View all photos\n  </LightboxTrigger>\n</Lightbox>',
			composition: ["button", "gallery"],
		},
		{
			title: "Controlled",
			description: "Keep the position in the address bar",
			code: "<Lightbox\n  images={photos}\n  open={photoIndex !== null}\n  index={photoIndex ?? 0}\n  onIndexChange={setPhotoIndex}\n  onOpenChange={(open) => setPhotoIndex(open ? 0 : null)}\n/>",
			composition: ["routing", "gallery"],
		},
	],
	ai: {
		whenToUse: "Use when people need to see pictures large and page between them: product photos, a property listing, attachments in a ticket.",
		whenNotToUse: "Don't use for one decorative image. Don't use for forms or messages over the page; use Dialog. Don't use to browse small cards in place; use Carousel.",
		commonMistakes: [
			"Leaving alt empty; the image is the content here, so describe it",
			"Repeating the alt text as the caption; the caption should add something",
			"Leaving out thumbnail for large photos; the row then loads every file in full",
			"Putting a trigger outside the Lightbox, which throws an error",
		],
		antiPatterns: [
			{
				mistake: "Building an image viewer from Dialog and buttons",
				insteadUse: "dialog",
				why: "Use Dialog for tasks and messages. Lightbox adds paging, zoom, swipe and focus return for pictures.",
			},
			{
				mistake: "Opening a viewer to compare two versions of a picture",
				insteadUse: "compare-slider",
				why: "Paging hides one version. CompareSlider lines both up.",
			},
		],
		relatedComponents: ["dialog", "carousel", "compare-slider", "masonry"],
		accessibilityNotes: "A modal dialog: focus stays inside and returns to the trigger. Arrow keys page and follow the reading direction, Home and End jump, plus, minus and 0 zoom, and Escape closes. When zoomed, the picture becomes a focusable scroll area where the arrow keys pan. Each change announces the position and alt text, and the caption describes the dialog.",
	},
	tags: ["lightbox", "gallery", "image-viewer", "photo", "zoom", "fullscreen"],
};
