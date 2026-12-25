import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthForgotPassword } from "../auth-forgot-password/auth-forgot-password.js";
import { AuthResetPassword } from "../auth-reset-password/auth-reset-password.js";
import { AuthSignInSplit } from "../auth-sign-in-split/auth-sign-in-split.js";
import { AuthSignUpCard } from "../auth-sign-up-card/auth-sign-up-card.js";
import { AuthVerifyEmail } from "../auth-verify-email/auth-verify-email.js";
import { AuthVerifyOtp } from "../auth-verify-otp/auth-verify-otp.js";
import type { AuthAdapter } from "./auth-adapter.js";
import { sendAuthRequest, useKeepFocus } from "./auth-form.js";

/**
 * A button that is disabled during a request, like the ones in the blocks.
 * @returns The button and a second control to move focus to
 */
function Form({ busy }: { busy: boolean }) {
	useKeepFocus(busy);
	return (
		<>
			<button disabled={busy}>Send</button>
			<input aria-label="Other" />
		</>
	);
}

describe("useKeepFocus", () => {
	it("gives focus back to the button that the request disabled", () => {
		const { rerender } = render(<Form busy={false} />);
		const button = screen.getByRole("button");
		button.focus();
		rerender(<Form busy />);
		// What a browser does to a focused button that becomes disabled.
		button.blur();
		rerender(<Form busy={false} />);
		expect(button).toHaveFocus();
	});

	it("does not take focus from where the user moved it", () => {
		const { rerender } = render(<Form busy={false} />);
		screen.getByRole("button").focus();
		rerender(<Form busy />);
		screen.getByLabelText("Other").focus();
		rerender(<Form busy={false} />);
		expect(screen.getByLabelText("Other")).toHaveFocus();
	});
});

type RejectionListener = (reason: unknown) => void;

/** The part of Node's `process` used below. This package has no Node types. */
declare const process: {
	listeners(event: "unhandledRejection"): RejectionListener[];
	on(event: "unhandledRejection", listener: RejectionListener): void;
	removeAllListeners(event: "unhandledRejection"): void;
};

describe("an adapter that redirects with Next.js", () => {
	/** What `redirect()` throws. Next.js navigates when nothing handles it. */
	const redirect = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/dashboard;307;" });
	const leave = () => Promise.reject(redirect);

	const unhandled = vi.fn();
	let testRunner: RejectionListener[] = [];
	beforeEach(() => {
		// The test runner fails on every unhandled rejection. These are the point.
		testRunner = process.listeners("unhandledRejection");
		process.removeAllListeners("unhandledRejection");
		process.on("unhandledRejection", unhandled);
	});
	afterEach(() => {
		process.removeAllListeners("unhandledRejection");
		for (const listener of testRunner) process.on("unhandledRejection", listener);
		unhandled.mockReset();
	});

	it("passes the redirect on, and still reports other errors", async () => {
		await expect(sendAuthRequest(leave)).rejects.toBe(redirect);
		const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
		const failed = await sendAuthRequest(() => Promise.reject(Object.assign(new Error("x"), { digest: "123" })));
		expect(failed.ok).toBe(false);
		errorSpy.mockRestore();
	});

	const adapter: AuthAdapter = {
		signInWithPassword: leave,
		signInWithSocial: leave,
		signUpWithPassword: leave,
		requestPasswordReset: leave,
		resetPassword: leave,
		verifyOtp: leave,
		resendOtp: leave,
		resendMagicLink: leave,
	};
	const github = [{ provider: "github", label: "Continue with GitHub", icon: null }] as const;

	it.each<[string, React.ReactNode, Record<string, string>, RegExp]>([
		["AuthForgotPassword", <AuthForgotPassword key="1" adapter={adapter} />, { Email: "a@b.co" }, /send reset/i],
		[
			"AuthResetPassword",
			<AuthResetPassword key="2" adapter={adapter} token="t" />,
			{ "New password": "hunter2pw", "Confirm new password": "hunter2pw" },
			/save new/i,
		],
		[
			"AuthSignInSplit",
			<AuthSignInSplit key="3" adapter={adapter} />,
			{ Email: "a@b.co", Password: "hunter2pw" },
			/^sign in$/i,
		],
		["AuthSignInSplit, social", <AuthSignInSplit key="4" adapter={adapter} socialProviders={github} />, {}, /github/i],
		[
			"AuthSignUpCard",
			<AuthSignUpCard key="5" adapter={adapter} />,
			{ Email: "a@b.co", Password: "hunter2pw", "Confirm password": "hunter2pw" },
			/create account/i,
		],
		["AuthSignUpCard, social", <AuthSignUpCard key="6" adapter={adapter} socialProviders={github} />, {}, /github/i],
		["AuthVerifyEmail", <AuthVerifyEmail key="7" adapter={adapter} email="a@b.co" />, {}, /resend/i],
		["AuthVerifyOtp, resend", <AuthVerifyOtp key="8" adapter={adapter} intent="sign-in" />, {}, /resend/i],
		["AuthVerifyOtp", <AuthVerifyOtp key="9" adapter={adapter} intent="sign-in" />, { "One-time code": "123456" }, /resend/i],
	])("%s lets Next.js have it, shows no error and does not stay locked", async (_name, block, fields, button) => {
		const user = userEvent.setup();
		render(block);
		for (const [label, text] of Object.entries(fields)) await user.type(screen.getByLabelText(label), text);
		const terms = screen.queryByLabelText(/i agree/i);
		if (terms && Object.keys(fields).length > 0) await user.click(terms);
		// The code sends itself when it is complete.
		if (!("One-time code" in fields)) await user.click(screen.getByRole("button", { name: button }));
		await vi.waitFor(() => expect(unhandled).toHaveBeenCalled());
		expect(unhandled.mock.calls[0]?.[0]).toBe(redirect);
		await act(async () => undefined);
		expect(screen.queryByRole("alert")).toBeNull();
		expect(screen.getByRole("button", { name: button })).toBeEnabled();
	});
});
