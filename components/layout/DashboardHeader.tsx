"use client";

import { Menu } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import type { Theme } from "@/lib/theme";

type DashboardHeaderProps = {
  username: string;
  onMenuClick: () => void;
  showThemeToggle: boolean;
  theme: Theme;
};

export function DashboardHeader({ username, onMenuClick, showThemeToggle, theme }: DashboardHeaderProps) {
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <header className="sticky top-0 z-20 flex h-[72px] items-center gap-4 border-b border-line bg-glass backdrop-blur-md gutter-x [--gx:1rem] max-sm:gap-2.5 sm:[--gx:2rem]">
      <button
        type="button"
        onClick={onMenuClick}
        className="grid size-10 shrink-0 place-items-center rounded-[11px] text-ink-2 hover:bg-hover pointer-coarse:size-11 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-6" />
      </button>

      <div className="min-w-0">
        <h1 className="truncate text-[17px] font-bold tracking-tight text-ink">
          Welcome back, <span className="text-brand-ink">{username}</span>
        </h1>
        <p className="hidden text-[12.5px] text-ink-3 sm:block" suppressHydrationWarning>
          {today}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-2.5">
        {showThemeToggle && <ThemeToggle initialTheme={theme} />}
      </div>
    </header>
  );
}
