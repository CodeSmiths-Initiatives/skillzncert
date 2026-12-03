import { notFound } from "next/navigation";
import { ActivityLog } from "@/features/admin/activity/ActivityLog";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function ActivityPage() {
  const { admin } = await requireDashboardUser();
  if (!admin) notFound();
  return <ActivityLog />;
}
