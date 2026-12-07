"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { logoutFromClient } from "@/lib/auth/client-logout";
import { getDashboardNav, type DashboardRole } from "@/lib/config/dashboard-nav";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { DashboardHeader } from "./DashboardHeader";
import { DashboardSidebar } from "./DashboardSidebar";

type DashboardShellProps = {
  role: DashboardRole;
  username: string;
  showThemeToggle: boolean;
  theme: Theme;
  /** Optional banner above the page content (e.g. a payment being confirmed). */
  notice?: React.ReactNode;
  children: React.ReactNode;
};

export function DashboardShell({ role, username, showThemeToggle, theme, notice, children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, startLogout] = useTransition();

  // Close the mobile drawer on Escape
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSidebarOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  const handleLogout = () =>
    startLogout(async () => {
      await logoutFromClient();
      router.push("/login");
      router.refresh();
    });

  const isAdmin = role === "admin";

  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[260px_1fr]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0a1a1c]/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 transition-transform duration-300 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <DashboardSidebar
          groups={getDashboardNav(role)}
          pathname={pathname}
          subtitle={isAdmin ? "Admin Console" : "Student Portal"}
          username={username}
          roleLabel={isAdmin ? "Administrator" : "Student"}
          onNavigate={() => setSidebarOpen(false)}
          onLogout={handleLogout}
          loggingOut={loggingOut}
        />
      </div>

      <div className="flex min-w-0 flex-col">
        <DashboardHeader
          username={username}
          onMenuClick={() => setSidebarOpen(true)}
          showThemeToggle={showThemeToggle}
          theme={theme}
        />
        <main className="w-full max-w-[1440px] flex-1 px-4 pb-12 pt-6 sm:px-8 sm:pt-7">
          {notice}
          {children}
        </main>
      </div>
    </div>
  );
}
