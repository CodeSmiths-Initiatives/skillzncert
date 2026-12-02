import { notFound } from "next/navigation";
import { PaymentHistory } from "@/features/student/history/PaymentHistory";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function PaymentHistoryPage() {
  const { user, admin } = await requireDashboardUser();
  // Admin payment history is built in Module 7
  if (admin) notFound();
  return <PaymentHistory name={user.username} email={user.email} />;
}
