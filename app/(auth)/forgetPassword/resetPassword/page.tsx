import { redirect } from "next/navigation";
import { firstParam } from "@/lib/auth/safe-next";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The old ResetPassword page never called the API. Password resets happen on
 * /forgetPassword/otp (code + new password → Strapi /auth/reset-password),
 * so send visitors there, keeping ?code= from an emailed link.
 */
export default async function ResetPasswordRedirect({ searchParams }: { searchParams: SearchParams }) {
	const code = firstParam((await searchParams).code);
	redirect(code ? `/forgetPassword/otp?code=${encodeURIComponent(code)}` : "/forgetPassword/otp");
}
