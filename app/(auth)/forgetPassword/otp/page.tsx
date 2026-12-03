import type { Metadata } from "next";
import ResetWithCode from "@/features/auth/Otp";
import { firstParam } from "@/lib/auth/safe-next";

export const metadata: Metadata = { title: "Choose a new password" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Reset with the emailed code. Strapi's reset link may supply it as ?code=. */
export default async function ResetWithCodePage({ searchParams }: { searchParams: SearchParams }) {
	const code = firstParam((await searchParams).code) ?? "";
	return <ResetWithCode initialCode={code.slice(0, 256)} />;
}
