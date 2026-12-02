import { notFound } from "next/navigation";
import { SettingsSection } from "@/features/dashboard/SettingsSection";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardSettingsPage() {
  const { user, admin } = await requireDashboardUser();
  if (!admin) notFound();

  return <SettingsSection initialUsername={user.username} initialEmail={user.email} />;
}
