/**
 * Turn Arabic-Indic, Persian and full-width digits into ASCII ones.
 * @param text - Text from an input.
 * @returns Text of the same length.
 * @internal
 */
export function toAsciiDigits(text: string): string {
	// The low four bits of each of these characters are the digit itself.
	return text.replace(/[\u0660-\u0669\u06F0-\u06F9\uFF10-\uFF19]/g, (digit) =>
		String(digit.charCodeAt(0) & 15),
	);
}
