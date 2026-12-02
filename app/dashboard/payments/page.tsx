import { AdminPaymentsSection } from "@/features/dashboard/AdminPaymentsSection";
import { PaymentsSection } from "@/features/dashboard/PaymentsSection";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardPaymentsPage() {
  const { user, admin } = await requireDashboardUser();

  return admin ? (
    <AdminPaymentsSection />
  ) : (
    <PaymentsSection userId={user.id} userEmail={user.email || ""} />
  );
}
