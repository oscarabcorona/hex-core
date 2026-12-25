import { defaultFilter } from "cmdk";

/**
 * Search the label. Items are identified by `value`, which the user never sees.
 * @returns The match score, 0 when it does not match
 * @internal
 */
export const filterByLabel = (_value: string, search: string, keywords: string[] = []) =>
	defaultFilter(keywords.join(" "), search);

/**
 * Identity of an option inside cmdk, which trims it and ignores an empty one.
 * @returns The value in quotes
 * @internal
 */
export const itemKey = (value: string) => JSON.stringify(value);
