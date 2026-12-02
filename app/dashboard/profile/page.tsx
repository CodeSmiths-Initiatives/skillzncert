import { notFound } from "next/navigation";
import { ProfileSection } from "@/features/dashboard/ProfileSection";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardProfilePage() {
  const { admin } = await requireDashboardUser();
  if (admin) notFound();

  return <ProfileSection />;
}
