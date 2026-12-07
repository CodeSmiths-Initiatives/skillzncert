"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Mail, ShieldCheck, User } from "lucide-react";
import { signupAction } from "@/actions/auth/signup.actions";
import { AuthField } from "@/components/form/AuthField";
import { FormAlert } from "@/components/form/FormAlert";
import { PasswordRules } from "@/components/form/PasswordRules";
import { useToast } from "@/components/toast/ToastContext";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { authHref } from "@/lib/auth/auth-links";
import {
	MESSAGES,
	PASSWORD_REGEX,
	USERNAME_REGEX,
	hasErrors,
	validateEmail,
	type FieldErrors,
} from "@/lib/auth/validation";
import type { PlanIntent } from "@/lib/plan-intent";
import { cn } from "@/lib/utils";
import { AuthHeading, AuthTabs } from "./AuthHeading";

type Field = "username" | "email" | "password" | "confirmPassword" | "agree";

type Props = {
	/** Plan picked on the landing page, carried on to the plan step. */
	planIntent: PlanIntent;
	/** Validated internal path to return to after login (from ?next=). */
	next: string | null;
};

export default function Register({ planIntent, next }: Props) {
	const router = useRouter();
	const { showToast } = useToast();
	const [isPending, startTransition] = useTransition();

	const [form, setForm] = useState({
		username: "",
		email: "",
		password: "",
		confirmPassword: "",
		agree: false,
	});
	const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
	const [formError, setFormError] = useState<string | null>(null);

	const errors: FieldErrors<Field> = {
		username: USERNAME_REGEX.test(form.username) ? undefined : MESSAGES.username,
		email: validateEmail(form.email),
		password: PASSWORD_REGEX.test(form.password) ? undefined : MESSAGES.password,
		confirmPassword:
			form.confirmPassword && form.password === form.confirmPassword ? undefined : MESSAGES.confirm,
		agree: form.agree ? undefined : MESSAGES.terms,
	};
	const show = (f: Field) => (touched[f] ? errors[f] : undefined);
	const ok = (f: Field) => !!touched[f] && !errors[f];

	const submit = (e: React.FormEvent) => {
		e.preventDefault();
		setTouched({ username: true, email: true, password: true, confirmPassword: true, agree: true });
		setFormError(null);
		if (hasErrors(errors)) return;

		startTransition(async () => {
			const result = await signupAction({
				username: form.username,
				email: form.email.trim(),
				password: form.password,
				agree: form.agree,
			});

			if (!result.success) {
				setFormError(result.message ?? "We couldn't create your account. Please try again.");
				return;
			}

			showToast({ type: "success", title: "Account created", description: "Log in to continue your application." });
			router.push(authHref("/login", { planIntent, next }));
		});
	};

	const bind = (name: Exclude<Field, "agree">) => ({
		value: form[name],
		onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
			setForm((f) => ({ ...f, [name]: e.target.value }));
			setFormError(null);
		},
		onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
	});

	return (
		<>
			<AuthTabs
				active="register"
				registerHref={authHref("/register", { planIntent, next })}
				loginHref={authHref("/login", { planIntent, next })}
			/>
			<AuthHeading
				title="Create your account"
				lead="Start your journey to becoming a certified network & cybersecurity professional."
			/>

			<form noValidate onSubmit={submit} className="flex flex-col gap-[15px]">
				{formError && <FormAlert>{formError}</FormAlert>}

				<AuthField label="Username" icon={User} autoComplete="username" autoCapitalize="none" spellCheck={false} error={show("username")} valid={ok("username")} {...bind("username")} />
				<AuthField label="Email address" icon={Mail} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} error={show("email")} valid={ok("email")} {...bind("email")} />
				<AuthField
					label="Create password"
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
					label="Confirm password"
					icon={ShieldCheck}
					type="password"
					autoComplete="new-password"
					revealable
					error={show("confirmPassword")}
					valid={ok("confirmPassword")}
					{...bind("confirmPassword")}
				/>

				<div className="flex flex-col gap-[7px]">
					<label
						className={cn(
							"flex cursor-pointer items-start gap-2.5 rounded-xl border bg-surface-2 px-3.5 py-3 text-[13px] leading-[1.45] text-ink-2",
							show("agree") ? "border-accent-red bg-[#fff7f7]" : "border-line"
						)}
					>
						<Checkbox
							className="mt-px"
							checked={form.agree}
							aria-invalid={show("agree") ? true : undefined}
							onCheckedChange={(v) => {
								setForm((f) => ({ ...f, agree: v === true }));
								setTouched((t) => ({ ...t, agree: true }));
							}}
						/>
						<span>
							{"I agree to Skillz'n'Cert's Terms of Service and Privacy Policy"}
							{/* TODO: link to the Terms and Privacy pages once they exist */}
						</span>
					</label>
					{show("agree") && <span className="text-xs font-medium text-accent-red">{show("agree")}</span>}
				</div>

				<Button type="submit" size="lg" className="w-full" loading={isPending}>
					{isPending ? "Creating account…" : "Create account"}
					{!isPending && <ArrowRight strokeWidth={2.5} />}
				</Button>
				<p className="-mt-0.5 flex items-center justify-center gap-1.5 text-xs text-ink-3">
					<Lock aria-hidden className="size-3" strokeWidth={2.5} />
					Your details are encrypted and never shared.
				</p>
			</form>

			<p className="mt-4 text-center text-[13.5px] text-ink-2">
				Already have an account?{" "}
				<Link href={authHref("/login", { planIntent, next })} className="font-semibold text-brand hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center pointer-coarse:justify-center">
					Log in
				</Link>
			</p>
		</>
	);
}
