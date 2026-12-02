import { notFound } from "next/navigation";
import { StudentProfile } from "@/features/student/profile/StudentProfile";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardProfilePage() {
  const { user, admin } = await requireDashboardUser();
  if (admin) notFound();
  return <StudentProfile email={user.email} />;
}
