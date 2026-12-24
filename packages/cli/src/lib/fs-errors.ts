import * as fs from "node:fs";
import * as path from "node:path";

/**
 * True for a Node filesystem error carrying an `errno` code.
 *
 * The alternative every call site reached for was `(err as
 * NodeJS.ErrnoException).code`, which asserts a shape nothing checked — a
 * thrown string or a plain object would read `undefined` and fall through
 * the wrong branch. This narrows instead, so the `code` read is sound.
 * @param error - A caught value
 * @returns Whether it is an errno-bearing Error
 */
export function isErrnoException(error: unknown): error is NodeJS.ErrnoException {
	return error instanceof Error && "code" in error;
}

/**
 * Write a file without ever replacing one by accident. The check and the write
 * are one step (`wx`), so a file created in between is safe too.
 * @param file - Absolute path; missing folders are created
 * @param content - File contents
 * @param overwrite - Whether an existing file may be replaced
 * @returns False when the file already existed and was left as it was
 */
export function writeFileSafely(file: string, content: string, overwrite: boolean): boolean {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	try {
		fs.writeFileSync(file, content, { encoding: "utf8", flag: overwrite ? "w" : "wx" });
		return true;
	} catch (error) {
		if (isErrnoException(error) && error.code === "EEXIST") return false;
		throw error;
	}
}
