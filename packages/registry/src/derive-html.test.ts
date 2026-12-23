import { describe, expect, it } from "vitest";
import { deriveHtmlSchema, findReactIdioms, isHtmlSlug, toHtmlSlug } from "./derive-html.js";
import type { ComponentSchemaInput } from "./schema.js";

const web: ComponentSchemaInput = {
	name: "card",
	displayName: "Card",
	description: "A container.",
	category: "component",
	props: [{ name: "className", type: "string", required: false, description: "Extra classes" }],
	slots: [{ name: "header", description: "CardHeader" }],
	examples: [{ title: "Basic", description: "A card", code: "<Card />" }],
	ai: {
		whenToUse: "Group related content.",
		whenNotToUse: "Don't nest cards.",
		commonMistakes: ["Nesting cards", "Passing asChild to CardTitle"],
		antiPatterns: [
			{ mistake: "Using a card as a button", insteadUse: "button" },
			{ mistake: "Wrapping a table", insteadUse: "table" },
		],
		relatedComponents: ["button"],
		accessibilityNotes: "A plain div.",
	},
	tags: ["card"],
};

const markup = [{ title: "Basic", description: "A card", code: '<div class="rounded-lg border"></div>' }];

describe("deriveHtmlSchema", () => {
	const html = deriveHtmlSchema(web, { examples: markup, ai: { relatedComponents: ["html-button"] } }, (n) => n === "html-button");

	it("names it html-<slug> on the html platform", () => {
		expect(html.name).toBe("html-card");
		expect(html.platform).toBe("html");
	});

	it("drops the React API: props and slots", () => {
		expect(html.props).toEqual([]);
		expect(html.slots).toEqual([]);
	});

	it("keeps only the inherited mistakes that name no React idiom", () => {
		expect(html.ai.commonMistakes).toEqual(["Nesting cards"]);
	});

	it("maps anti-patterns to HTML siblings and drops those with none", () => {
		expect(html.ai.antiPatterns).toEqual([{ mistake: "Using a card as a button", insteadUse: "html-button" }]);
	});

	it("tags it html and tailwind, and ships no dependencies", () => {
		expect(html.tags).toEqual(["card", "html", "tailwind"]);
		expect(html.dependencies).toEqual({ npm: [], internal: [], peer: [] });
	});

	it("refuses a schema that is not web", () => {
		expect(() => deriveHtmlSchema({ ...web, platform: "native" }, { examples: markup, ai: { relatedComponents: [] } }, () => false)).toThrow(
			/native schema/,
		);
	});
});

describe("findReactIdioms", () => {
	it("finds React API in prose and code", () => {
		expect(findReactIdioms("Pass className to override")).toHaveLength(1);
		expect(findReactIdioms("<Button onClick={go}>")).toHaveLength(2);
		expect(findReactIdioms('<button class="x" aria-label="Close">')).toEqual([]);
	});
});

describe("html slugs", () => {
	it("prefixes once", () => {
		expect(toHtmlSlug("button")).toBe("html-button");
		expect(toHtmlSlug("html-button")).toBe("html-button");
		expect(isHtmlSlug("html-button")).toBe(true);
		expect(isHtmlSlug("button")).toBe(false);
	});
});
