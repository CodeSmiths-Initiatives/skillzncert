import { notFound } from "next/navigation";
import { PaymentSettings } from "@/features/admin/payment-settings/PaymentSettings";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { requireNewFeatures } from "@/lib/config/features";

/** Flag only (preview editor; live prices stay in payment-plans.ts). */
export default async function PaymentSettingsPage() {
  requireNewFeatures();
  const { admin } = await requireDashboardUser();
  if (!admin) notFound();
  return <PaymentSettings />;
}
