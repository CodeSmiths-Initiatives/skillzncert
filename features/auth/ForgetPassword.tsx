"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, Mail } from "lucide-react";
import { forgotPasswordAction } from "@/actions/auth/forgot-password.actions";
import { AuthField } from "@/components/form/AuthField";
import { FormAlert } from "@/components/form/FormAlert";
import { useToast } from "@/components/toast/ToastContext";
import { Button } from "@/components/ui/button";
import { validateEmail } from "@/lib/auth/validation";
import { AuthHeading } from "./AuthHeading";

export default function ForgotPassword() {
	const router = useRouter();
	const { showToast } = useToast();
	const [isPending, startTransition] = useTransition();

	const [email, setEmail] = useState("");
	const [touched, setTouched] = useState(false);
	const [formError, setFormError] = useState<string | null>(null);
	const error = validateEmail(email);

	const submit = (e: React.FormEvent) => {
		e.preventDefault();
		setTouched(true);
		setFormError(null);
		if (error) return;

		startTransition(async () => {
			const result = await forgotPasswordAction(email.trim());

			if (!result.success) {
				setFormError(result.message ?? "We couldn't send the reset code. Please try again.");
				return;
			}

			showToast({
				type: "success",
				title: "Check your email",
				description: "If an account exists for that email, we've sent a reset code.",
			});
			router.push("/forgetPassword/otp");
		});
	};

	return (
		<>
			<AuthHeading
				icon={<KeyRound className="size-[22px]" />}
				title="Reset password"
				lead="Enter the email you registered with and we'll send you a reset code."
			/>

			<form noValidate onSubmit={submit} className="flex flex-col gap-[15px]">
				{formError && <FormAlert>{formError}</FormAlert>}

				<AuthField
					label="Email address"
					icon={Mail}
					type="email"
					autoComplete="email"
					autoCapitalize="none"
					spellCheck={false}
					value={email}
					error={touched ? error : undefined}
					onChange={(e) => {
						setEmail(e.target.value);
						setFormError(null);
					}}
					onBlur={() => setTouched(true)}
				/>

				<Button type="submit" size="lg" className="w-full" loading={isPending}>
					{isPending ? "Sending code…" : "Send reset code"}
				</Button>

				<div className="flex items-center justify-between gap-3 text-[13.5px]">
					<Link href="/login" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline pointer-coarse:min-h-11">
						<ArrowLeft aria-hidden className="size-4" />
						Back to login
					</Link>
					<Link href="/forgetPassword/otp" className="font-semibold text-brand hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center pointer-coarse:justify-center">
						I have a code
					</Link>
				</div>
			</form>
		</>
	);
}
