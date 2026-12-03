/** Formatting helpers for the student dashboard. */
export function naira(amountNaira: number): string {
  return `₦${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2 }).format(amountNaira)}`;
}

export function nairaFromKobo(kobo: number): string {
  return naira(Number(kobo) / 100);
}

export function shortDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function daysUntil(iso: string): number {
  const ms = new Date(iso).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
  return Math.round(ms / 86_400_000);
}

export function dueLabel(iso: string): { text: string; tone: "bad" | "warn" | "ok" } {
  const d = daysUntil(iso);
  if (d < 0) return { text: `${Math.abs(d)} day${d === -1 ? "" : "s"} overdue`, tone: "bad" };
  if (d === 0) return { text: "Due today", tone: "warn" };
  if (d <= 10) return { text: `Due in ${d} day${d === 1 ? "" : "s"}`, tone: "warn" };
  return { text: `Due in ${d} days`, tone: "ok" };
}

/** Display-only student number from the enrollment id (decision 5; real field in BACKEND_TODO). */
export function studentNumber(enrollmentId: number): string {
  return `SNC-${String(enrollmentId).padStart(5, "0")}`;
}
