import { OverviewSection } from "@/features/dashboard/OverviewSection";
import { StudentOverview } from "@/features/student/overview/StudentOverview";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardOverviewPage() {
  const { user, admin } = await requireDashboardUser();

  // Admin overview is restyled in Module 7
  if (admin) return <OverviewSection isAdmin userId={user.id} />;
  return <StudentOverview username={user.username} />;
}
