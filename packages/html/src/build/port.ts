/**
 * What a hand-ported HTML item declares beyond its markup.
 *
 * The folder name is the web slug the port derives from, the `.html` file
 * beside it holds the examples, and a `.js` file beside it, when present, is
 * the behavior. This object carries only the prose that has to change when
 * React goes away: how the item fails in plain HTML and how it reaches
 * assistive technology.
 */
export interface HtmlPort {
	/** Replaces the web description; inherits when omitted. */
	description?: string;
	ai: {
		/** Inherits when omitted. */
		whenToUse?: string;
		/** Inherits when omitted. */
		whenNotToUse?: string;
		/** Mistakes specific to the markup and script. */
		commonMistakes: readonly string[];
		/** How the markup reaches assistive technology, and what the script adds. */
		accessibilityNotes: string;
	};
}
