import { AdminSchedule } from "@/features/admin/schedule/AdminSchedule";
import { ClassSchedule } from "@/features/student/schedule/ClassSchedule";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardSchedulePage() {
  const { admin } = await requireDashboardUser();
  return admin ? <AdminSchedule /> : <ClassSchedule />;
}
