"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown when the dashboard can't load (e.g. the server can't be reached to confirm the session). */
export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-5">
      <div className="max-w-md rounded-card border border-line bg-surface p-8 text-center shadow-soft">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-warn-soft text-warn">
          <WifiOff className="size-7" />
        </div>
        <h1 className="text-xl font-bold text-ink">We couldn&apos;t load your dashboard</h1>
        <p className="mt-2 text-ink-2">
          We couldn&apos;t reach the server. Check your connection and try again. Your data is safe.
        </p>
        <Button className="mt-5" onClick={reset}>
          <RefreshCw /> Try again
        </Button>
      </div>
    </div>
  );
}
