import { notFound } from "next/navigation";
import { EnrolleesSection } from "@/features/dashboard/EnrolleesSection";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardEnrolleesPage() {
  const { admin } = await requireDashboardUser();
  if (!admin) notFound();

  return <EnrolleesSection />;
}
