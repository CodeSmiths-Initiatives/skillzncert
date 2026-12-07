"use client";

import { useState, useTransition } from "react";
import { Moon, Sun } from "lucide-react";
import { setThemeAction } from "@/actions/theme/set-theme.actions";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

/**
 * Switches data-theme on <html> immediately, then saves the choice to the `theme` cookie
 * so the server renders the same theme on the next request (no flash).
 */
export function ThemeToggle({
  initialTheme,
  className,
}: {
  initialTheme: Theme;
  className?: string;
}) {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [, startTransition] = useTransition();

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    startTransition(() => setThemeAction(next));
  };

  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-[11px] border border-line bg-surface pointer-coarse:size-11 text-ink-2 transition hover:border-ink-3 hover:text-ink",
        className
      )}
    >
      {theme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  );
}
