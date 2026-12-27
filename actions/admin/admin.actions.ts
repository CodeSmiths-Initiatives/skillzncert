"use server";

/**
 * Admin data actions (real Strapi data). Every action: requireAdmin() (identity verified
 * with Strapi via getVerifiedUser), then admin-wide reads with adminReadToken().
 */
import { requireAdmin } from "@/lib/auth/guards";
import { adminReadToken } from "@/lib/auth/admin-token";
import { REVENUE_SHARE } from "@/lib/config/revenue-share";
import { fetchRevenuePartners } from "@/lib/services/revenue-partner.service";
import { FINANCE_TOOLS_ENABLED, FINANCE_TOOLS_OFF } from "@/lib/config/features";
import { fetchMonthlyTrends, type MonthlyTrend } from "@/lib/services/dashboard.service";
import { fetchAllPaymentDues } from "@/lib/services/payment-due.service";
import { fetchAllPayments, fetchPaymentsPage, type PaymentsPage, type PaymentsPageQuery } from "@/lib/services/payment.service";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };
const LOAD_FAILED = "We couldn't load this data. Check your connection and try again.";

export async function getPaymentsPageAction(q: PaymentsPageQuery): Promise<Result<PaymentsPage>> {
  const g = await requireAdmin();
  if (!g.ok) return g;
  try {
    const clean: PaymentsPageQuery = {
      page: Number(q?.page) || 1,
      pageSize: Number(q?.pageSize) || 20,
      search: typeof q?.search === "string" ? q.search.slice(0, 100) : undefined,
      planId: typeof q?.planId === "string" && /^[a-z-]{3,20}$/.test(q.planId) ? q.planId : undefined,
      from: typeof q?.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(q.from) ? q.from : undefined,
      to: typeof q?.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(q.to) ? `${q.to}T23:59:59.999Z` : undefined,
    };
    return { ok: true, data: await fetchPaymentsPage(adminReadToken(g.token), clean) };
  } catch (error) {
    console.error("[getPaymentsPageAction]", error);
    return { ok: false, message: LOAD_FAILED };
  }
}

export type OverviewCharts = {
  trends: MonthlyTrend[];
  status: { paid: number; pending: number; overdue: number };
  plans: { planName: string; count: number; revenue: number }[];
};

export async function getOverviewChartsAction(): Promise<Result<OverviewCharts>> {
  const g = await requireAdmin();
  if (!g.ok) return g;
  try {
    const token = adminReadToken(g.token);
    const [payments, dues] = await Promise.all([fetchAllPayments(token), fetchAllPaymentDues(token)]);
    const now = Date.now();
    const open = dues.filter((d) => d.status === "pending" || d.status === "overdue");
    return {
      ok: true,
      data: {
        trends: await fetchMonthlyTrends(token, payments, 6),
        plans: Object.values(
          payments.reduce<Record<string, { planName: string; count: number; revenue: number }>>((acc, p) => {
            // Group instalments with their plan ("Silver Plan - Installment 2" → "Silver Plan")
            const name = (p.planName ?? "Other").replace(/\s*-\s*Installment.*$/i, "");
            acc[name] ??= { planName: name, count: 0, revenue: 0 };
            acc[name].count += 1;
            acc[name].revenue += Number(p.amount || 0);
            return acc;
          }, {})
        ).sort((a, b) => b.revenue - a.revenue),
        status: {
          paid: payments.length,
          pending: open.filter((d) => new Date(d.dueDate).getTime() >= now).length,
          overdue: open.filter((d) => new Date(d.dueDate).getTime() < now).length,
        },
      },
    };
  } catch (error) {
    console.error("[getOverviewChartsAction]", error);
    return { ok: false, message: LOAD_FAILED };
  }
}

/* ---------------- Revenue sharing (flag only until finance confirms) ---------------- */
export type RevenueRow = { date: string; reference: string; student: string; plan: string; paid: number; base: number };
export type RevenueReport = {
  totalPaid: number;
  totalBase: number;
  includesProcessingFee: boolean;
  partners: { id: string; name: string; percent: number; amount: number }[];
  rows: RevenueRow[];
};

export async function getRevenueShareAction(q: { from?: string; to?: string; planId?: string }): Promise<Result<RevenueReport>> {
  if (!FINANCE_TOOLS_ENABLED) return { ok: false, message: FINANCE_TOOLS_OFF };
  const g = await requireAdmin();
  if (!g.ok) return g;
  try {
    // Partners from Strapi once finance has entered them (read with the admin's own login)
    const share = await fetchRevenuePartners(g.token);
    if (share.problem) return { ok: false, message: share.problem };
    const from = q?.from && /^\d{4}-\d{2}-\d{2}$/.test(q.from) ? new Date(`${q.from}T00:00:00`) : null;
    const to = q?.to && /^\d{4}-\d{2}-\d{2}$/.test(q.to) ? new Date(`${q.to}T23:59:59.999`) : null;
    const planId = typeof q?.planId === "string" ? q.planId : "";
    const payments = (await fetchAllPayments(adminReadToken(g.token))).filter((p) => {
      const d = new Date(p.paymentDate);
      return (!from || d >= from) && (!to || d <= to) && (!planId || p.planId === planId);
    });
    const fee = REVENUE_SHARE.includeProcessingFee ? 0 : REVENUE_SHARE.processingFeeNaira;
    const rows: RevenueRow[] = payments.map((p) => {
      const paid = Number(p.amount || 0);
      // Online payments include the fee; manual records may not — never go below zero
      const base = p.reference && paid > fee ? paid - fee : paid;
      return {
        date: p.paymentDate,
        reference: p.reference ?? "—",
        student: p.enrollment ? `${p.enrollment.firstName} ${p.enrollment.lastName}` : p.emailAddress,
        plan: p.planName ?? "—",
        paid,
        base,
      };
    });
    const totalBase = rows.reduce((s, r) => s + r.base, 0);
    return {
      ok: true,
      data: {
        totalPaid: rows.reduce((s, r) => s + r.paid, 0),
        totalBase,
        includesProcessingFee: REVENUE_SHARE.includeProcessingFee,
        partners: share.partners.map((p) => ({
          id: p.id,
          name: p.name,
          percent: p.percent,
          amount: Math.round(((totalBase * p.percent) / 100) * 100) / 100,
        })),
        rows,
      },
    };
  } catch (error) {
    console.error("[getRevenueShareAction]", error);
    return { ok: false, message: LOAD_FAILED };
  }
}
