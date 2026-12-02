import { cookies } from "next/headers";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ThemeScript } from "@/components/theme/ThemeScript";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, admin } = await requireDashboardUser();
  // Students: dark mode is on now (all student sections restyled in Module 6).
  // Admins: still behind the flag until their sections are restyled (Module 7).
  const themeEnabled = !admin || NEW_FEATURES_ENABLED;
  const theme = themeEnabled ? parseTheme((await cookies()).get(THEME_COOKIE)?.value) : "light";

  return (
    <>
      <ThemeScript theme={theme} />
      <DashboardShell
        role={admin ? "admin" : "student"}
        username={user.username}
        showThemeToggle={themeEnabled}
        theme={theme}
      >
        {children}
      </DashboardShell>
    </>
  );
}
