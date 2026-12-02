import ApplicationLanding from "@/features/auth/ApplicationLanding";
import { getEnrollmentStatusAction } from "@/actions/enrollment/get-status.actions";
import { getAuthUser } from "@/lib/auth/get-auth-user";
import { parsePlanIntent } from "@/lib/plan-intent";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
 const { user } = await getAuthUser();

  const enrollmentStatus = await getEnrollmentStatusAction();

  return (
    <ApplicationLanding
      userName={user?.username ?? "User"}
      enrollmentStatus={enrollmentStatus}
      planIntent={parsePlanIntent(await searchParams)}
    />
  );
}
