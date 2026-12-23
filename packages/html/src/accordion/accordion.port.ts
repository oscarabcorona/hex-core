import type { HtmlPort } from "../build/port.js";

/** HTML port of Accordion: <details> and <summary>, no script. */
export const port: HtmlPort = {
	description: "A vertically stacked set of collapsible sections, on the native <details> and <summary> elements.",
	ai: {
		whenToUse:
			"Use for FAQ sections, settings groups, or any content that benefits from progressive disclosure. Give the items one shared name for FAQs (one open at a time); leave it out for settings.",
		commonMistakes: [
			"Putting interactive content inside <summary>; it is the toggle, and a link or button inside it competes with it",
			"Forgetting the shared name attribute when only one item may be open",
			"Removing the group class from <details>: the chevron rotates with group-open",
		],
		accessibilityNotes:
			"<details> and <summary> are a native disclosure: Enter and Space toggle it and screen readers announce expanded or collapsed. Items that share a name close each other. Each title is an <h3>; change the level to fit the page. Some screen readers announce a summary only as a button and leave its heading out of heading navigation. The chevron is aria-hidden.",
	},
};
