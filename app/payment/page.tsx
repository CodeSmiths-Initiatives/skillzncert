import { getAuthUser } from "@/lib/auth/get-auth-user";
import Payment from "@/features/auth/Payment";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { parsePlanIntent, withPlanIntent } from "@/lib/plan-intent";

export default async function page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user } = await getAuthUser();
  // Plan picked on the landing page (?plan=&category=)
  const intent = parsePlanIntent(await searchParams);

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(withPlanIntent("/payment", intent))}`);
  }

  const { plan, category } = intent;

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <Payment userEmail={user.email} initialCategory={category} initialPlan={plan} />
    </Suspense>
  );
}
