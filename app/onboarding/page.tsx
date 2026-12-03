import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Onboarding from "@/features/auth/onboarding";
import { getAuthUser } from "@/lib/auth/get-auth-user";
import { parsePlanIntent, withPlanIntent } from "@/lib/plan-intent";

export const metadata: Metadata = { title: "Application" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function OnboardingPage({ searchParams }: { searchParams: SearchParams }) {
	const { user } = await getAuthUser();
	// Plan picked on the landing page (?plan=&category=), carried on to /payment
	const planIntent = parsePlanIntent(await searchParams);

	if (!user) {
		redirect(`/login?next=${encodeURIComponent(withPlanIntent("/onboarding", planIntent))}`);
	}

	return (
		<Onboarding
			userKey={String(user.documentId || user.id)}
			email={user.email}
			username={user.username}
			planIntent={planIntent}
		/>
	);
}
