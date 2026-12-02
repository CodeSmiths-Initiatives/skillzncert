import { SupportInbox } from "@/features/admin/support/SupportInbox";
import { Support } from "@/features/student/support/Support";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { requireNewFeatures } from "@/lib/config/features";

/** Flag only (mock data shared by the admin and student sides; see BACKEND_TODO.md). */
export default async function Page() {
  requireNewFeatures();
  const { admin } = await requireDashboardUser();
  return admin ? <SupportInbox /> : <Support />;
}
