import type { Metadata } from "next";
import Login from "@/features/auth/Login";
import { firstParam, safeNextPath } from "@/lib/auth/safe-next";
import { parsePlanIntent } from "@/lib/plan-intent";

export const metadata: Metadata = { title: "Log in" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
	const params = await searchParams;
	return <Login planIntent={parsePlanIntent(params)} next={safeNextPath(firstParam(params.next))} />;
}
