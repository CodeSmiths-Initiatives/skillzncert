"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Hash, Lock, ShieldCheck } from "lucide-react";
import { resetPasswordAction } from "@/actions/auth/reset-password.actions";
import { AuthField } from "@/components/form/AuthField";
import { FormAlert } from "@/components/form/FormAlert";
import { PasswordRules } from "@/components/form/PasswordRules";
import { useToast } from "@/components/toast/ToastContext";
import { Button } from "@/components/ui/button";
import { MESSAGES, PASSWORD_REGEX, hasErrors, type FieldErrors } from "@/lib/auth/validation";
import { AuthHeading } from "./AuthHeading";

type Field = "code" | "password" | "confirmPassword";

/** Reset with the code from the email (Strapi /auth/reset-password). The code can arrive via ?code=. */
export default function ResetWithCode({ initialCode = "" }: { initialCode?: string }) {
	const router = useRouter();
	const { showToast } = useToast();
	const [isPending, startTransition] = useTransition();

	const [form, setForm] = useState({ code: initialCode, password: "", confirmPassword: "" });
	const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
	const [formError, setFormError] = useState<string | null>(null);

	const errors: FieldErrors<Field> = {
		code: form.code.trim() ? undefined : MESSAGES.code,
		password: PASSWORD_REGEX.test(form.password) ? undefined : MESSAGES.password,
		confirmPassword:
			form.confirmPassword && form.password === form.confirmPassword ? undefined : MESSAGES.confirm,
	};
	const show = (f: Field) => (touched[f] ? errors[f] : undefined);
	const ok = (f: Field) => !!touched[f] && !errors[f];

	const submit = (e: React.FormEvent) => {
		e.preventDefault();
		setTouched({ code: true, password: true, confirmPassword: true });
		setFormError(null);
		if (hasErrors(errors)) return;

		startTransition(async () => {
			const result = await resetPasswordAction({
				code: form.code.trim(),
				password: form.password,
				passwordConfirmation: form.confirmPassword,
			});

			if (!result.success) {
				setFormError(result.message ?? "We couldn't reset your password. Please try again.");
				return;
			}

			showToast({
				type: "success",
				title: "Password updated",
				description: "You can now log in with your new password.",
			});
			router.push("/login");
		});
	};

	const bind = (name: Field) => ({
		value: form[name],
		onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
			setForm((f) => ({ ...f, [name]: e.target.value }));
			setFormError(null);
		},
		onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
	});

	return (
		<>
			<AuthHeading
				icon={<ShieldCheck className="size-[22px]" />}
				title="Choose a new password"
				lead="Enter the reset code from your email, then choose a new password."
			/>

			<form noValidate onSubmit={submit} className="flex flex-col gap-[15px]">
				{formError && <FormAlert>{formError}</FormAlert>}

				<AuthField
					label="Reset code"
					icon={Hash}
					autoComplete="one-time-code"
					autoCapitalize="none"
					autoCorrect="off"
					spellCheck={false}
					error={show("code")}
					valid={ok("code")}
					{...bind("code")}
				/>
				<AuthField
					label="New password"
					icon={Lock}
					type="password"
					autoComplete="new-password"
					revealable
					error={show("password")}
					valid={ok("password")}
					{...bind("password")}
				>
					<PasswordRules password={form.password} />
				</AuthField>
				<AuthField
					label="Confirm new password"
					icon={ShieldCheck}
					type="password"
					autoComplete="new-password"
					revealable
					error={show("confirmPassword")}
					valid={ok("confirmPassword")}
					{...bind("confirmPassword")}
				/>

				<Button type="submit" size="lg" className="w-full" loading={isPending}>
					{isPending ? "Updating password…" : "Update password"}
				</Button>

				<div className="flex items-center justify-between gap-3 text-[13.5px]">
					<Link href="/login" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline pointer-coarse:min-h-11">
						<ArrowLeft aria-hidden className="size-4" />
						Back to login
					</Link>
					<Link href="/forgetPassword" className="font-semibold text-brand hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center pointer-coarse:justify-center">
						Send a new code
					</Link>
				</div>
			</form>
		</>
	);
}
