/** One example of an HTML item: a titled, described piece of markup. */
export interface HtmlExample {
	title: string;
	description: string;
	html: string;
}

/**
 * `<!-- Example: Title | Description -->` opens each section of an item's
 * `.html` file, for the generated items and the hand-ported ones alike, so
 * every installed file reads the same way and can be split back apart.
 */
const EXAMPLE_HEADER = /^<!-- Example: (.+?) \| (.+?) -->$/gm;

/**
 * The text of an item's installed `.html` file: every example under its header.
 * @param examples - The examples, in order
 * @returns The file contents, ending in a newline
 */
export function exampleFile(examples: readonly HtmlExample[]): string {
	return `${examples.map((e) => `<!-- Example: ${e.title} | ${e.description} -->\n${e.html}`).join("\n\n")}\n`;
}

/**
 * Split an item's `.html` file into its examples.
 * @param source - The file's contents
 * @param file - The file's path, for error messages
 * @returns The examples, in file order
 * @throws {Error} When the file has no example header, or text before the first one
 */
export function parseExamples(source: string, file: string): HtmlExample[] {
	const headers = [...source.matchAll(EXAMPLE_HEADER)];
	if (headers.length === 0) throw new Error(`${file}: no "<!-- Example: Title | Description -->" header`);
	if (source.slice(0, headers[0].index).trim() !== "") {
		throw new Error(`${file}: markup before the first example header`);
	}
	return headers.map((header, i) => {
		const start = header.index + header[0].length;
		const end = i + 1 < headers.length ? headers[i + 1].index : source.length;
		return { title: header[1], description: header[2], html: source.slice(start, end).trim() };
	});
}
