import { notFound } from "next/navigation";
import { RevenueSharing } from "@/features/admin/revenue/RevenueSharing";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { requireFinanceTools } from "@/lib/config/features";

/** Flag only until finance confirms the partners and percentages. */
export default async function RevenuePage() {
  requireFinanceTools();
  const { admin } = await requireDashboardUser();
  if (!admin) notFound();
  return <RevenueSharing />;
}
