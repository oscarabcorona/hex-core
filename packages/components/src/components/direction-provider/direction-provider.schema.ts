import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const directionProviderSchema: ComponentSchemaDefinition = {
	name: "direction-provider",
	displayName: "Direction Provider",
	description:
		"Sets left-to-right or right-to-left reading direction for the components inside, with a hook to read it.",
	category: "component",
	subcategory: "layout",
	props: [
		{
			name: "direction",
			type: "enum",
			required: true,
			description: "Reading direction for everything inside.",
			enumValues: ["ltr", "rtl"],
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Additional CSS classes, merged last.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the wrapper element. Needs React 19.",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description: "The app, or the part of it that needs this direction.",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["@base-ui/react@~1.10.0", "@radix-ui/react-direction", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [],
	examples: [
		{
			title: "Right-to-left section",
			description: "Layout and controls inside follow Arabic reading order.",
			code: '<DirectionProvider direction="rtl">\n  <div lang="ar" className="flex gap-2">\n    <Input aria-label="البريد الإلكتروني" />\n    <Button>اشترك</Button>\n  </div>\n</DirectionProvider>',
			composition: ["rtl", "i18n", "form"],
		},
		{
			title: "Whole app",
			description: "Set the page direction as well, so popups in the body follow it.",
			code: '<html lang="he" dir="rtl">\n  <body>\n    <DirectionProvider direction="rtl">{children}</DirectionProvider>\n  </body>\n</html>',
			composition: ["rtl", "i18n", "layout"],
		},
		{
			title: "Read the direction",
			description: "Pick a value that CSS logical properties cannot express.",
			code: 'function NextLabel() {\n  const direction = useReadingDirection();\n  return <span>{direction === "rtl" ? "←" : "→"}</span>;\n}',
			composition: ["rtl", "hook"],
		},
	],
	ai: {
		whenToUse:
			"Use once near the root of an app that supports Arabic, Hebrew, Persian or Urdu, or around a section whose direction differs from the page.",
		whenNotToUse:
			"Do not use to align text or reorder a row (use CSS), or as a translation layer: it changes direction only.",
		commonMistakes: [
			"Leaving dir off the html element, so popups rendered in the body stay left-to-right",
			"Using left and right classes inside, which do not flip: use start and end",
			"Forgetting lang, so screen readers use the wrong voice",
		],
		antiPatterns: [
			{
				mistake: "Wrapping a row only to reverse its order",
				insteadUse: "cluster",
				why: "Reversing with direction also flips punctuation and arrow keys. Order children in a layout component instead.",
			},
			{
				mistake: "Wrapping a popup trigger and expecting the popup to inherit dir",
				insteadUse: "portal",
				why: "Portaled content takes CSS from its container, so dir must be on html or on that container.",
			},
		],
		relatedComponents: ["portal", "cluster", "app-shell"],
		accessibilityNotes:
			"Sets a dir attribute on a wrapper that adds no box. Arrow keys and popup alignment follow in components built on Radix and on Base UI. Also set lang, so text is pronounced correctly.",
	},
	tags: ["rtl", "ltr", "i18n", "direction", "localization"],
};
