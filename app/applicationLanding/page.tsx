import ApplicationLanding from "@/features/auth/ApplicationLanding";
import { getEnrollmentStatusAction } from "@/actions/enrollment/get-status.actions";
import { getAuthUser } from "@/lib/auth/get-auth-user";
import { hasPendingReference } from "@/lib/payments/pending-ref";
import { parsePlanIntent, withPlanIntent } from "@/lib/plan-intent";
import { redirect } from "next/navigation";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
 const { user } = await getAuthUser();
  const planIntent = parsePlanIntent(await searchParams);
  // Identity is verified with Strapi; an invalid/expired token means "log in again"
  if (!user) redirect(`/login?next=${encodeURIComponent(withPlanIntent("/applicationLanding", planIntent))}`);

  const enrollmentStatus = await getEnrollmentStatusAction();

  return (
    <ApplicationLanding
      userName={user.username}
      enrollmentStatus={enrollmentStatus}
      planIntent={planIntent}
      hasPendingPayment={await hasPendingReference()}
    />
  );
}
