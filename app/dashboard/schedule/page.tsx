import { ScheduleSection } from "@/features/dashboard/ScheduleSection";
import { ClassSchedule } from "@/features/student/schedule/ClassSchedule";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardSchedulePage() {
  const { admin } = await requireDashboardUser();
  return admin ? <ScheduleSection /> : <ClassSchedule />;
}
