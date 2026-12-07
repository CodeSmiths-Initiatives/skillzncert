import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Payment from "@/features/auth/Payment";
import { getAuthUser } from "@/lib/auth/get-auth-user";
import { fetchOwnEnrollment, type OwnEnrollment } from "@/lib/payments/own-enrollment";
import { hasPendingReference } from "@/lib/payments/pending-ref";
import { APPLICATION_TO_PLAN_CATEGORY } from "@/lib/payments/pricing";
import { parsePlanIntent, withPlanIntent } from "@/lib/plan-intent";

export const metadata: Metadata = { title: "Choose your plan" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PaymentPage({ searchParams }: { searchParams: SearchParams }) {
  const { user, token } = await getAuthUser();
  // Plan picked on the landing page (?plan=&category=)
  const intent = parsePlanIntent(await searchParams);

  if (!user || !token) {
    redirect(`/login?next=${encodeURIComponent(withPlanIntent("/payment", intent))}`);
  }

  let enrollment: OwnEnrollment | null = null;
  let lookupFailed = false;
  try {
    enrollment = await fetchOwnEnrollment(user.id, token);
  } catch (error) {
    // Show the page anyway; checkout re-checks on the server and explains any problem
    lookupFailed = true;
    console.error("[payment page] enrollment lookup", error);
  }
  if (!lookupFailed && !enrollment) redirect(withPlanIntent("/onboarding", intent));
  if (enrollment?.isPaymentDone) redirect("/dashboard");

  const appliedCategory = enrollment?.currentEducationLevel
    ? APPLICATION_TO_PLAN_CATEGORY[enrollment.currentEducationLevel]
    : undefined;

  return (
    <Payment
      userEmail={user.email}
      initialCategory={intent.category ?? appliedCategory}
      initialPlan={intent.plan}
      appliedCategory={appliedCategory}
      hasPendingPayment={await hasPendingReference()}
    />
  );
}
