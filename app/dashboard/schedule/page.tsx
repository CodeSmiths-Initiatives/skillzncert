import { notFound } from "next/navigation";
import { ScheduleSection } from "@/features/dashboard/ScheduleSection";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardSchedulePage() {
  const { admin } = await requireDashboardUser();
  // Student class schedule (hybrid days) is a new feature built in Module 6.
  if (!admin) notFound();

  return <ScheduleSection />;
}
