"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, User } from "lucide-react";
import { loginAction } from "@/actions/auth/login.actions";
import { AuthField } from "@/components/form/AuthField";
import { FormAlert } from "@/components/form/FormAlert";
import { useToast } from "@/components/toast/ToastContext";
import { Button } from "@/components/ui/button";
import { authHref } from "@/lib/auth/auth-links";
import { isAdmin } from "@/lib/auth/roles";
import { safeNextPath } from "@/lib/auth/safe-next";
import { MESSAGES, hasErrors, type FieldErrors } from "@/lib/auth/validation";
import { withPlanIntent, type PlanIntent } from "@/lib/plan-intent";
import { AuthHeading, AuthTabs } from "./AuthHeading";

type Field = "email" | "password";

type Props = {
	/** Plan picked on the landing page, carried on to the plan step. */
	planIntent: PlanIntent;
	/** Validated internal path to return to after login (from ?next=). */
	next: string | null;
};

export default function Login({ planIntent, next }: Props) {
	const router = useRouter();
	const { showToast } = useToast();
	const [isPending, startTransition] = useTransition();

	const [form, setForm] = useState({ email: "", password: "" });
	const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
	const [formError, setFormError] = useState<string | null>(null);

	const errors: FieldErrors<Field> = {
		// Email or username: Strapi /api/auth/local accepts either as `identifier`
		email: form.email.trim() ? undefined : MESSAGES.identifierRequired,
		password: form.password ? undefined : MESSAGES.passwordRequired,
	};
	const show = (f: Field) => (touched[f] ? errors[f] : undefined);

	const submit = (e: React.FormEvent) => {
		e.preventDefault();
		setTouched({ email: true, password: true });
		setFormError(null);
		if (hasErrors(errors)) return;

		startTransition(async () => {
			const result = await loginAction({ email: form.email.trim(), password: form.password });

			if (!result.success) {
				setFormError(result.message ?? "We couldn't log you in. Please try again.");
				return;
			}

			showToast({ type: "success", title: "Welcome back", description: "Taking you to your account…" });

			// JWT is stored in an httpOnly cookie by the server action.
			const usual =
				result.user && isAdmin(result.user)
					? "/dashboard"
					: withPlanIntent("/applicationLanding", planIntent);
			router.push(safeNextPath(next) ?? usual);
			router.refresh();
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
			<AuthTabs
				active="login"
				registerHref={authHref("/register", { planIntent, next })}
				loginHref={authHref("/login", { planIntent, next })}
			/>
			<AuthHeading title="Welcome back" lead="Log in to track your growth and continue your application." />

			<form noValidate onSubmit={submit} className="flex flex-col gap-[15px]">
				{formError && <FormAlert>{formError}</FormAlert>}

				<AuthField
					label="Email or username"
					icon={User}
					type="text"
					autoComplete="username"
					autoCapitalize="none"
					spellCheck={false}
					error={show("email")}
					{...bind("email")}
				/>
				<AuthField
					label="Password"
					icon={Lock}
					type="password"
					autoComplete="current-password"
					revealable
					error={show("password")}
					{...bind("password")}
				/>

				<div className="flex justify-end text-[13px]">
					<Link href="/forgetPassword" className="font-semibold text-brand hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center pointer-coarse:justify-center">
						Forgot password?
					</Link>
				</div>

				<Button type="submit" size="lg" className="w-full" loading={isPending}>
					{isPending ? "Logging in…" : "Log in"}
					{!isPending && <ArrowRight strokeWidth={2.5} />}
				</Button>
			</form>

			<p className="mt-4 text-center text-[13.5px] text-ink-2">
				New here?{" "}
				<Link href={authHref("/register", { planIntent, next })} className="font-semibold text-brand hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center pointer-coarse:justify-center">
					Create an account
				</Link>
			</p>
		</>
	);
}
