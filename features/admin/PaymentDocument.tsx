"use client";

import { Printer } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { site } from "@/lib/config/site";
import { naira, shortDate } from "@/lib/student/format";
import { printElement } from "@/lib/student/print";

export type PaymentDocumentData = {
  key: string;
  kind: "invoice" | "receipt";
  studentName: string;
  studentEmail: string;
  planName: string;
  amount: number;
  status: string;
  paymentDate?: string;
  dueDate?: string;
  reference?: string;
  method?: string;
};

/** Invoice (open dues) or receipt (completed payments), printed alone. */
export function PaymentDocument({ doc, onClose }: { doc: PaymentDocumentData | null; onClose: () => void }) {
  const number = doc ? `${doc.kind === "invoice" ? "INV" : "RCT"}-${doc.key.replace(/[^a-zA-Z0-9]/g, "").slice(-8).toUpperCase()}` : "";
  return (
    <Modal isOpen={!!doc} onClose={onClose} title={doc?.kind === "invoice" ? "Invoice" : "Receipt"} size="sm">
      {doc && (
        <div className="pb-2">
          <div id="payment-document" className="rounded-xl border border-line p-5">
            <div className="flex items-start justify-between gap-3">
              <BrandMark subtitle={site.partnerLine} document />
              <span className="font-mono text-xs text-ink-3">{number}</span>
            </div>
            <h3 className="mt-4 text-lg font-bold text-ink">{doc.kind === "invoice" ? "Invoice" : "Payment receipt"}</h3>
            <dl className="mt-3 text-sm">
              {(
                [
                  ["Student", doc.studentName],
                  ["Email", doc.studentEmail],
                  ["Plan", doc.planName || "—"],
                  ["Status", doc.status],
                  ...(doc.paymentDate ? [["Paid on", shortDate(doc.paymentDate)]] : []),
                  ...(doc.dueDate ? [["Due date", shortDate(doc.dueDate)]] : []),
                  ...(doc.method ? [["Method", doc.method]] : []),
                  ["Reference", doc.reference || "—"],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line-2 py-2 last:border-0">
                  <dt className="shrink-0 text-ink-3">{k}</dt>
                  <dd className="min-w-0 text-right font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-surface-2 px-4 py-3">
              <span className="font-semibold text-ink-2">{doc.kind === "invoice" ? "Amount due" : "Amount paid"}</span>
              <b className="text-xl text-ink">{naira(doc.amount)}</b>
            </div>
            <p className="mt-4 text-xs text-ink-3">
              {site.name} · {site.address.line} · {site.phone} · {site.email}
            </p>
          </div>
          <Button className="mt-4 w-full" onClick={() => printElement("payment-document")}>
            <Printer /> Print
          </Button>
        </div>
      )}
    </Modal>
  );
}
