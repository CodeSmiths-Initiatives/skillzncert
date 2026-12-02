import { notFound } from "next/navigation";
import { AdminEnrollees } from "@/features/admin/enrollees/AdminEnrollees";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardEnrolleesPage() {
  const { admin } = await requireDashboardUser();
  if (!admin) notFound();
  return <AdminEnrollees />;
}
