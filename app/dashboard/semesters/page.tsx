import { notFound } from "next/navigation";
import { AdminSemesters } from "@/features/admin/semesters/AdminSemesters";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { requireNewFeatures } from "@/lib/config/features";

export default async function DashboardSemestersPage() {
  requireNewFeatures();
  const { admin } = await requireDashboardUser();
  if (!admin) notFound();
  return <AdminSemesters />;
}
