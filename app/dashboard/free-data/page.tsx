import { AdminFreeData } from "@/features/admin/free-data/AdminFreeData";
import { FreeData } from "@/features/student/free-data/FreeData";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { requireNewFeatures } from "@/lib/config/features";

/** Flag only (mock data shared by the admin and student sides; see BACKEND_TODO.md). */
export default async function Page() {
  requireNewFeatures();
  const { admin } = await requireDashboardUser();
  return admin ? <AdminFreeData /> : <FreeData />;
}
