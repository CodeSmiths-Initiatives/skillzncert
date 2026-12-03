import "server-only";

/**
 * Revenue sharing split. Server-only: partner names and percentages never reach the
 * browser — only computed figures (see actions/admin/revenue.actions.ts).
 *
 * TODO: confirm with finance — partners, percentages and whether the ₦2,000 processing
 * fee is shared. Values below come from the admin console design.
 */
export const REVENUE_SHARE = {
  // TODO: confirm with finance
  partners: [
    { id: "sec-concepts", name: "Sec-Concepts Networks", percent: 43 },
    { id: "cloutedge", name: "Cloutedge Int. Services", percent: 35 },
    { id: "partner-3", name: "Yusuf Azeemah", percent: 7 },
    { id: "portal-ops", name: "Portal Management and Operations", percent: 5 },
    { id: "adverts", name: "Adverts", percent: 10 },
  ],
  // TODO: confirm with finance — the ₦2,000 processing fee is excluded by default
  includeProcessingFee: false,
  processingFeeNaira: 2000,
} as const;

const total = REVENUE_SHARE.partners.reduce((s, p) => s + p.percent, 0);
if (total !== 100) {
  throw new Error(`lib/config/revenue-share.ts: partner percentages add up to ${total}%, not 100%`);
}
