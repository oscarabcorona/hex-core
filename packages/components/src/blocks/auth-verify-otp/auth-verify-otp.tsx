"use client";

import { REGEXP_ONLY_DIGITS } from "input-otp";
import * as React from "react";
import { Alert, AlertDescription, AlertTitle } from "../../components/alert/alert.js";
import {
	InputOTP,
	InputOTPGroup,
	InputOTPSlot,
} from "../../components/input-otp/input-otp.js";
import { Button } from "../../primitives/button/button.js";
import { cn } from "../../lib/utils.js";
import type { AuthAdapter, AuthOtpIntent } from "../_shared/auth-adapter.js";
import { sendAuthRequest, useKeepFocus } from "../_shared/auth-form.js";

export interface AuthVerifyOtpProps {
	adapter: AuthAdapter;
	/** Forwarded verbatim to adapter.verifyOtp({ code, intent }). */
	intent: AuthOtpIntent;
	/** Total number of digits in the code. Defaults to 6. */
	length?: number;
	/** Seconds the resend button stays disabled after each successful resend. */
	resendCooldownSeconds?: number;
	className?: string;
	onSuccess?: (redirect: string | undefined) => void;
}

const HEADINGS: Record<AuthOtpIntent, { title: string; description: (length: number) => string }> = {
	"sign-in": {
		title: "Enter your sign-in code",
		description: (length) =>
			`We sent a ${length}-digit code to your email or phone. Enter it below to sign in.`,
	},
	"verify-email": {
		title: "Verify your email",
		description: (length) =>
			`Enter the ${length}-digit code we sent to confirm your email address.`,
	},
	mfa: {
		title: "Two-factor authentication",
		description: (length) => `Enter the ${length}-digit code from your authenticator app.`,
	},
};

const VERIFY_FAILED = "Couldn’t verify code";
const RESEND_FAILED = "Couldn’t resend the code";

/**
 * One-time-code verification page. Renders an `InputOTP` of `length` slots
 * and submits automatically when the code is full. Routes verification
 * through `adapter.verifyOtp({ code, intent })`. Optional resend button
 * calls `adapter.resendOtp({ intent })` when implemented.
 */
export function AuthVerifyOtp({
	adapter,
	intent,
	length = 6,
	resendCooldownSeconds = 30,
	className,
	onSuccess,
}: AuthVerifyOtpProps) {
	const [code, setCode] = React.useState("");
	const [submitting, setSubmitting] = React.useState(false);
	const [resending, setResending] = React.useState(false);
	const [cooldownLeft, setCooldownLeft] = React.useState(0);
	const [error, setError] = React.useState<{ title: string; message: string } | null>(null);
	// Dedup guard for the auto-submit effect.
	//
	// The effect depends on `submitting` so it can short-circuit while a
	// request is in flight. After the request resolves, `submitting` flips
	// false → the effect re-runs → the same `code` value is still full → it
	// would auto-submit again. The ref captures the value we last dispatched
	// so a second pass is a no-op. Reset back to "" on error (alongside
	// `setCode("")`) so the user can re-enter the same digits without the
	// guard short-circuiting.
	const lastSubmittedRef = React.useRef<string>("");
	useKeepFocus(resending);

	React.useEffect(() => {
		if (cooldownLeft <= 0) return;
		const timer = setTimeout(() => setCooldownLeft((s) => s - 1), 1000);
		return () => clearTimeout(timer);
	}, [cooldownLeft]);

	const handleSubmit = React.useCallback(
		async (codeToSubmit: string) => {
			if (!adapter.verifyOtp) {
				console.warn(
					"[AuthVerifyOtp] adapter.verifyOtp is not implemented — wire it up before exposing the form.",
				);
				setError({
					title: VERIFY_FAILED,
					message: "Verification is currently unavailable. Please try again later.",
				});
				return;
			}
			setError(null);
			setSubmitting(true);
			const result = await sendAuthRequest(() =>
				adapter.verifyOtp?.({ code: codeToSubmit, intent }),
			).finally(() => setSubmitting(false));
			if (!result.ok) {
				setError({
					title: VERIFY_FAILED,
					message: result.error?.message ?? "Check the code and try again.",
				});
				// Reset both the visible value and the dedup ref so the user can
				// re-enter the same digits without the effect short-circuiting.
				setCode("");
				lastSubmittedRef.current = "";
				return;
			}
			onSuccess?.(result.redirect);
		},
		[adapter, intent, onSuccess],
	);

	// Auto-submit when the code reaches full length. Guarded by a ref so the
	// effect doesn't re-fire when `submitting` flips back to false after the
	// request resolves — `setCode("")` on error already gives a fresh attempt.
	React.useEffect(() => {
		if (code.length !== length) return;
		if (submitting) return;
		if (lastSubmittedRef.current === code) return;
		lastSubmittedRef.current = code;
		void handleSubmit(code);
	}, [code, length, submitting, handleSubmit]);

	async function handleResend() {
		if (cooldownLeft > 0) return;
		if (!adapter.resendOtp) {
			console.warn(
				"[AuthVerifyOtp] adapter.resendOtp is not implemented — hide the resend button or wire the method.",
			);
			setError({
				title: RESEND_FAILED,
				message: "Resending is currently unavailable. Please try again later.",
			});
			return;
		}
		setError(null);
		setResending(true);
		const result = await sendAuthRequest(() => adapter.resendOtp?.({ intent })).finally(() => setResending(false));
		if (!result.ok) {
			setError({
				title: RESEND_FAILED,
				message: result.error?.message ?? "Please try again.",
			});
			return;
		}
		setCooldownLeft(resendCooldownSeconds);
		setCode("");
	}

	const heading = HEADINGS[intent];
	const slots = React.useMemo(
		() => Array.from({ length }, (_, i) => i),
		[length],
	);
	const cooldownLabel =
		cooldownLeft > 0 ? `Resend in ${cooldownLeft}s` : "Resend code";

	return (
		<div className={cn("flex min-h-svh items-center justify-center p-6 sm:p-10", className)}>
			<div className="w-full max-w-sm space-y-6">
				<header className="space-y-2 text-center">
					<h1 className="text-2xl font-semibold tracking-tight">{heading.title}</h1>
					<p className="text-sm text-muted-foreground">{heading.description(length)}</p>
				</header>

				{error ? (
					<Alert variant="destructive">
						<AlertTitle as="h2">{error.title}</AlertTitle>
						<AlertDescription>{error.message}</AlertDescription>
					</Alert>
				) : null}

				<div className="flex flex-col items-center gap-4">
					<InputOTP
						maxLength={length}
						value={code}
						// input-otp handles a paste itself, even in a read-only field.
						onChange={(value) => {
							if (!submitting) setCode(value);
						}}
						// Not disabled: that would drop focus, and with it the next code.
						readOnly={submitting}
						containerClassName={submitting ? "opacity-50" : undefined}
						pattern={REGEXP_ONLY_DIGITS}
						pasteTransformer={(text) => text.replace(/\D/g, "")}
						aria-label="One-time code"
					>
						<InputOTPGroup>
							{slots.map((i) => (
								<InputOTPSlot key={i} index={i} />
							))}
						</InputOTPGroup>
					</InputOTP>

					{adapter.resendOtp ? (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={handleResend}
							disabled={resending || submitting}
							loading={resending}
							// Not `disabled`: that would drop the focus of whoever just pressed it.
							aria-disabled={cooldownLeft > 0 || undefined}
							className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
						>
							{cooldownLabel}
						</Button>
					) : null}
				</div>
			</div>
		</div>
	);
}
