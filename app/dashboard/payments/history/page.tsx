import { AdminPaymentHistory } from "@/features/admin/history/AdminPaymentHistory";
import { PaymentHistory } from "@/features/student/history/PaymentHistory";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function PaymentHistoryPage() {
  const { user, admin } = await requireDashboardUser();
  return admin ? <AdminPaymentHistory /> : <PaymentHistory name={user.username} email={user.email} />;
}
