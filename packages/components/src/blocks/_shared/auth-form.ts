"use client";

/*
 * What the auth blocks share around a request to the adapter.
 * Internal: each block ships its own copy, and the package exports none of it.
 */

import * as React from "react";
import type { AuthAdapterResult } from "../_shared/auth-adapter.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Whether a string looks like an email address.
 * @param value - What the user typed
 * @returns True when it is worth sending to the server
 */
export function isEmail(value: string): boolean {
	return EMAIL_REGEX.test(value);
}

/**
 * Whether an error is how Next.js navigates: `redirect()` throws it.
 * @param error - What the adapter threw
 * @returns True when Next.js has to see it
 */
function isNextRedirect(error: unknown): boolean {
	if (!(error instanceof Error) || !("digest" in error)) return false;
	return typeof error.digest === "string" && error.digest.startsWith("NEXT_REDIRECT");
}

/**
 * Call the adapter, turning a rejection (network down) into a failed result.
 * A Next.js redirect still rejects, so clear the busy state in `finally`.
 * @param request - Calls one adapter method, if the adapter has it
 * @returns The adapter's result, or an error the block can show
 */
export async function sendAuthRequest(
	request: () => Promise<AuthAdapterResult> | undefined,
): Promise<AuthAdapterResult> {
	try {
		const result = await request();
		if (result) return result;
	} catch (error) {
		// Next.js listens for unhandled rejections, and navigates.
		if (isNextRedirect(error)) throw error;
		// The user sees plain text, so the cause has to go somewhere.
		console.error("[AuthAdapter] The request failed.", error);
	}
	return {
		ok: false,
		error: { code: "network", message: "Something went wrong. Please try again." },
	};
}

/**
 * Give focus back after a request. Browsers drop it when the focused button
 * is disabled while the request runs.
 * @param busy - Whether a request is running
 */
export function useKeepFocus(busy: boolean): void {
	React.useEffect(() => {
		if (!busy) return;
		const focused = document.activeElement;
		return () => {
			// Leave it alone when the user has moved on.
			if (document.activeElement === document.body && focused instanceof HTMLElement) focused.focus();
		};
	}, [busy]);
}
