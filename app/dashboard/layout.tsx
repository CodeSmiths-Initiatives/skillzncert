import { cookies } from "next/headers";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ThemeScript } from "@/components/theme/ThemeScript";
import { requireDashboardUser } from "@/lib/auth/dashboard-user";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, admin } = await requireDashboardUser();
  // Dark mode for everyone: all student (Module 6) and admin (Module 7) sections are restyled.
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <>
      <ThemeScript theme={theme} />
      <DashboardShell
        role={admin ? "admin" : "student"}
        username={user.username}
        showThemeToggle
        theme={theme}
      >
        {children}
      </DashboardShell>
    </>
  );
}
