import { AdminAnnouncements } from "@/features/admin/announcements/AdminAnnouncements";
import { Announcements } from "@/features/student/announcements/Announcements";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { requireNewFeatures } from "@/lib/config/features";

/** Flag only (mock data shared by the admin and student sides; see BACKEND_TODO.md). */
export default async function Page() {
  requireNewFeatures();
  const { admin } = await requireDashboardUser();
  return admin ? <AdminAnnouncements /> : <Announcements />;
}
