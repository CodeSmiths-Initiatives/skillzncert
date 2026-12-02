import { OverviewSection } from "@/features/dashboard/OverviewSection";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";

export default async function DashboardOverviewPage() {
  const { user, admin } = await requireDashboardUser();

  return (
    <OverviewSection
      isAdmin={admin}
      userId={user.id}
      userDocumentId={admin ? undefined : user.documentId || user.id.toString()}
    />
  );
}
