import type { Metadata } from "next";
import Register from "@/features/auth/Register";
import { firstParam, safeNextPath } from "@/lib/auth/safe-next";
import { parsePlanIntent } from "@/lib/plan-intent";

export const metadata: Metadata = { title: "Create account" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
	const params = await searchParams;
	return <Register planIntent={parsePlanIntent(params)} next={safeNextPath(firstParam(params.next))} />;
}
