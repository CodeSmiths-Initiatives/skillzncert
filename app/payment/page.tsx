import { getAuthUser } from "@/lib/auth/get-auth-user";
import Payment from "@/features/auth/Payment";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { parsePlanIntent } from "@/lib/plan-intent";

export default async function page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user } = await getAuthUser();

  if (!user) {
    redirect("/login");
  }

  // Plan picked on the landing page (?plan=&category=)
  const { plan, category } = parsePlanIntent(await searchParams);

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <Payment userEmail={user.email} initialCategory={category} initialPlan={plan} />
    </Suspense>
  );
}
