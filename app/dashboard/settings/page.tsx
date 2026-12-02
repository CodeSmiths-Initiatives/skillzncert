import { notFound } from "next/navigation";
import { AdminSettings } from "@/features/admin/settings/AdminSettings";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardSettingsPage() {
  const { user, admin } = await requireDashboardUser();
  if (!admin) notFound();
  return <AdminSettings username={user.username} email={user.email} />;
}
