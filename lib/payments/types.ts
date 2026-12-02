import type { PlanCategory, PlanTier } from "@/lib/plan-intent";

/** Paystack popup config built by startPlanCheckoutAction (no secrets). */
export type CheckoutMetadata =
  | {
      type?: "plan";
      userId: number;
      enrollmentDocumentId: string;
      category: PlanCategory;
      tier: PlanTier;
      instalment: number;
      custom_fields: { display_name: string; variable_name: string; value: string }[];
    }
  | {
      type: "instalment";
      userId: number;
      enrollmentDocumentId: string;
      dueDocumentId: string;
      planId: string;
      instalment: number;
      custom_fields: { display_name: string; variable_name: string; value: string }[];
    };

export type CheckoutConfig = {
  reference: string;
  email: string;
  amount: number; // kobo
  currency: "NGN";
  subaccount: string;
  channels: string[];
  metadata: CheckoutMetadata;
};

export type PaymentReceipt = {
  reference: string;
  planName: string;
  categoryLabel: string;
  amountKobo: number;
  paidAt: string;
  batchName: string | null;
  customerCode: string | null;
  email: string;
  totalInstalments: number;
  nextPaymentDate: string | null;
  /** Set for instalment payments (2, 3, 4…). */
  instalmentNumber?: number;
};

export type VerifyResult =
  | { state: "success"; receipt: PaymentReceipt }
  | { state: "failed"; reference: string; cancelled?: boolean }
  | { state: "not_found"; reference: string }
  | { state: "mismatch"; reference: string }
  | { state: "duplicate"; reference: string }
  | { state: "pending"; reference: string }
  | { state: "network_error"; reference: string }
  | { state: "error"; reference: string; message: string }
  | { state: "unauthenticated"; reference: string };
