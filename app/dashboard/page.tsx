import { AdminOverview } from "@/features/admin/overview/AdminOverview";
import { StudentOverview } from "@/features/student/overview/StudentOverview";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardOverviewPage() {
  const { user, admin } = await requireDashboardUser();
  return admin ? <AdminOverview username={user.username} /> : <StudentOverview username={user.username} />;
}
