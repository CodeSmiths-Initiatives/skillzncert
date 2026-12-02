import { AdminPaymentsSection } from "@/features/dashboard/AdminPaymentsSection";
import { StudentPayments } from "@/features/student/payments/StudentPayments";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardPaymentsPage() {
  const { admin } = await requireDashboardUser();
  return admin ? <AdminPaymentsSection /> : <StudentPayments />;
}
