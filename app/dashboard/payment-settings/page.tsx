import { notFound } from "next/navigation";
import { PaymentSettings } from "@/features/admin/payment-settings/PaymentSettings";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { requireFinanceTools } from "@/lib/config/features";

/** Flag only (preview editor; live prices stay in payment-plans.ts). */
export default async function PaymentSettingsPage() {
  requireFinanceTools();
  const { admin } = await requireDashboardUser();
  if (!admin) notFound();
  return <PaymentSettings />;
}
