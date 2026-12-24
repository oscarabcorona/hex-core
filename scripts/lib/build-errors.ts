/** Collects the errors of a build that keeps going after each one. */
export interface BuildErrors {
	/**
	 * Print an error and remember it.
	 * @param message - What went wrong, naming the file or item
	 */
	report(message: string): void;
	/** Print the total and make the process exit non-zero if there was any. */
	finish(): void;
}

/**
 * Create an error log for a build that skips a broken input and carries on,
 * so one run lists every problem but can never end as a success.
 * @returns The log
 */
export function createBuildErrors(): BuildErrors {
	let count = 0;
	return {
		report(message) {
			count++;
			console.error(`  ERROR: ${message}`);
		},
		finish() {
			if (count === 0) return;
			console.error(`\n✗ ${count} error${count === 1 ? "" : "s"}: those items are missing from the registry.`);
			process.exitCode = 1;
		},
	};
}
