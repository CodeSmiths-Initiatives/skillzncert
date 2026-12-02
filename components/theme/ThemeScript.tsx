"use client";

import { useEffect } from "react";
import type { Theme } from "@/lib/theme";

/**
 * Applies the dashboard theme to <html>.
 * - The inline script runs during the initial HTML parse, before paint, so a full page load
 *   never flashes light → dark.
 * - The effect covers client-side navigation into the dashboard (inline scripts don't run then)
 *   and resets <html> to light when leaving it, so public pages stay light.
 */
export function ThemeScript({ theme }: { theme: Theme }) {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    return () => {
      root.dataset.theme = "light";
    };
  }, [theme]);

  return (
    <script
      // theme is "light" | "dark" (parsed server-side), so this string is safe to inline.
      dangerouslySetInnerHTML={{
        __html: `document.documentElement.dataset.theme=${JSON.stringify(theme)};`,
      }}
    />
  );
}
