import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for Carousel. */
export const carouselSchema: ComponentSchemaDefinition = {
	name: "carousel",
	displayName: "Carousel",
	category: "component",
	subcategory: "display",
	description: "Slides that move by button, dot, arrow key or swipe, horizontally or vertically. Optional autoplay pauses on hover, focus and reduced motion, and has a stop button.",
	props: [
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Accessible name of the carousel, without the word 'carousel'. Needed unless aria-labelledby is set",
		},
		{
			name: "orientation",
			type: "enum",
			required: false,
			default: "horizontal",
			enumValues: ["horizontal", "vertical"],
			description: "Direction the slides travel. Vertical needs a height on CarouselContent",
		},
		{
			name: "loop",
			type: "boolean",
			required: false,
			default: false,
			description: "Wraps from the last slide to the first",
		},
		{
			name: "align",
			type: "enum",
			required: false,
			default: "start",
			enumValues: ["start", "center", "end"],
			description: "Where the current slide rests when several show at once",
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
			description: "Called after any move: (index: number) => void",
		},
		{
			name: "autoplay",
			type: "number",
			required: false,
			description: "Milliseconds between automatic moves. Leave out for none",
		},
		{
			name: "getAnnouncement",
			type: "function",
			required: false,
			description: "CarouselContent: builds the text announced after a move: (position: number, total: number) => string",
		},
		{
			name: "label",
			type: "string",
			required: false,
			description: "CarouselPrevious, CarouselNext, CarouselDots: accessible name",
		},
		{
			name: "getDotLabel",
			type: "function",
			required: false,
			description: "CarouselDots: builds the name of one dot: (position: number) => string",
		},
		{
			name: "pauseLabel",
			type: "string",
			required: false,
			default: "Stop slide rotation",
			description: "CarouselPlayPause: name while rotation is on",
		},
		{
			name: "playLabel",
			type: "string",
			required: false,
			default: "Start slide rotation",
			description: "CarouselPlayPause: name while rotation is off",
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
			name: "orientation",
			description: "Direction the slides travel",
			default: "horizontal",
			values: [
				{
					value: "horizontal",
					description: "Sideways",
					useWhen: "almost always; it matches swiping on a phone",
				},
				{
					value: "vertical",
					description: "Up and down",
					useWhen: "the space is tall and narrow, such as a side panel",
				},
			],
		},
		{
			name: "align",
			description: "Resting place of the current slide",
			default: "start",
			values: [
				{
					value: "start",
					description: "At the start edge",
					useWhen: "slides fill the width, or the next one peeks in",
				},
				{
					value: "center",
					description: "In the middle",
					useWhen: "one slide is the focus and both neighbors show",
				},
				{
					value: "end",
					description: "At the end edge",
					useWhen: "the newest slide is last and should sit at the edge",
				},
			],
		},
	],
	slots: [
		{
			name: "CarouselContent",
			description: "Window that holds the slides",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "CarouselItem",
			description: "One slide; a direct child of CarouselContent",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "CarouselPrevious",
			description: "Button to the previous slide",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "CarouselNext",
			description: "Button to the next slide",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "CarouselDots",
			description: "One button per position",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "CarouselPlayPause",
			description: "Stops and starts autoplay; required with autoplay",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["embla-carousel-react", "clsx", "tailwind-merge"],
		internal: ["lib/utils", "primitives/button/button"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground", "accent", "accent-foreground", "input", "ring"],
	examples: [
		{
			title: "Quotes with arrows and dots",
			description: "One slide at a time",
			code: '<Carousel aria-label="Customer stories">\n  <CarouselContent>\n    <CarouselItem>We cut review time in half.</CarouselItem>\n    <CarouselItem>New people ship on day one.</CarouselItem>\n    <CarouselItem>Dark mode took an hour.</CarouselItem>\n  </CarouselContent>\n  <div className="flex items-center justify-between">\n    <CarouselPrevious />\n    <CarouselDots />\n    <CarouselNext />\n  </div>\n</Carousel>',
			composition: ["marketing", "testimonial"],
		},
		{
			title: "Several at once",
			description: "Three on wide screens, one on phones",
			code: '<Carousel aria-label="Related products" loop>\n  <CarouselContent>\n    <CarouselItem className="md:basis-1/3">Lamp</CarouselItem>\n    <CarouselItem className="md:basis-1/3">Chair</CarouselItem>\n    <CarouselItem className="md:basis-1/3">Desk</CarouselItem>\n    <CarouselItem className="md:basis-1/3">Shelf</CarouselItem>\n  </CarouselContent>\n  <div className="flex gap-2">\n    <CarouselPrevious />\n    <CarouselNext />\n  </div>\n</Carousel>',
			composition: ["commerce", "card"],
		},
		{
			title: "Autoplay with a stop button",
			description: "The stop button comes first in Tab order",
			code: '<Carousel aria-label="Announcements" autoplay={6000} loop>\n  <CarouselPlayPause />\n  <CarouselContent>\n    <CarouselItem>Version 3 is out.</CarouselItem>\n    <CarouselItem>Join the workshop on Friday.</CarouselItem>\n  </CarouselContent>\n</Carousel>',
			composition: ["marketing", "autoplay"],
		},
		{
			title: "Vertical",
			description: "The window has a height",
			code: '<Carousel aria-label="Tips" orientation="vertical">\n  <CarouselContent className="h-40">\n    <CarouselItem>Press K to search.</CarouselItem>\n    <CarouselItem>Press G to go to a page.</CarouselItem>\n  </CarouselContent>\n  <CarouselDots />\n</Carousel>',
			composition: ["panel"],
		},
	],
	ai: {
		whenToUse: "Use to browse a short set of equal items where seeing one at a time is fine: product photos, quotes, related items.",
		whenNotToUse: "Don't use for content everyone must see; most people never reach the second slide. Use a Grid or Masonry. Don't use for steps in order; use Stepper. Don't use to view photos at full size; use Lightbox.",
		commonMistakes: [
			"Using autoplay without CarouselPlayPause; people must be able to stop moving content",
			"Wrapping CarouselItem in a div or fragment; it must be a direct child of CarouselContent",
			"Leaving CarouselContent without a height when vertical; the slides then do not move",
			"Putting the main call to action on a later slide",
			"Adding a word such as 'carousel' to aria-label; it is announced already",
		],
		antiPatterns: [
			{
				mistake: "Hiding key features behind slides",
				insteadUse: "grid",
				why: "A grid shows everything at once. Later slides are rarely seen.",
			},
			{
				mistake: "Walking through a form in slides",
				insteadUse: "stepper",
				why: "Stepper shows progress and keeps the order. A carousel lets people skip ahead.",
			},
			{
				mistake: "Switching between named views",
				insteadUse: "tabs",
				why: "Tabs say what each view holds. Dots do not.",
			},
		],
		relatedComponents: ["lightbox", "grid", "masonry", "tabs", "stepper"],
		accessibilityNotes: "Follows the APG carousel pattern: a named section with the carousel role description, and slides named by position. Arrow keys follow the orientation and reading direction, and are left alone inside inputs, sliders and menus. Moves are announced politely, never while rotating. Autoplay pauses on hover and focus and does not start with reduced motion. Buttons at an end stay focusable. Slides out of view stay in the reading order, and Tab brings them into view.",
	},
	tags: ["carousel", "slider", "slideshow", "gallery", "swipe", "autoplay"],
};
