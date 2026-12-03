import { notFound } from "next/navigation";
import { Referrals } from "@/features/student/referrals/Referrals";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { requireNewFeatures } from "@/lib/config/features";

/** Flag-only (mock data, see BACKEND_TODO.md). The admin version is Module 7. */
export default async function Page() {
  requireNewFeatures();
  const { admin } = await requireDashboardUser();
  if (admin) notFound();
  return <Referrals />;
}
