import { cookies } from "next/headers";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ThemeScript } from "@/components/theme/ThemeScript";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, admin } = await requireDashboardUser();
  const theme = NEW_FEATURES_ENABLED
    ? parseTheme((await cookies()).get(THEME_COOKIE)?.value)
    : "light";

  return (
    <>
      <ThemeScript theme={theme} />
      <DashboardShell
        role={admin ? "admin" : "student"}
        username={user.username}
        showThemeToggle={NEW_FEATURES_ENABLED}
        theme={theme}
      >
        {children}
      </DashboardShell>
    </>
  );
}
