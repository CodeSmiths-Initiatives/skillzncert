// Payment Plans Configuration with Installment Support
export interface PaymentPlanConfig {
  id: string;
  name: string;
  amount: number; // Total amount in kobo
  currency: string;
  price: string;
  headerBg: string;
  cardBg: string;
  discount: number;
  duration: string;
  durationMonths: number; // Duration in months for calculations
  description: string;
  features: string[];
  installments: {
    count: number; // Total number of installments
    firstPayment: number; // First payment amount in kobo
    subsequentPayment: number; // Subsequent payment amount in kobo
    intervalMonths: number; // Months between payments
  };
}

export const ONLINE_PAYMENT_PLANS: Record<string, PaymentPlanConfig> = {
  gold: {
    id: "gold",
    name: "Gold Plan",
    amount: 50000000, // ₦500,000 in kobo (one-time payment)
    currency: "NGN",
    price: "₦500,000.00",
    headerBg: "bg-[#7a5c1e]",
    cardBg: "bg-[#f5e9c8]",
    discount: 50,
    duration: "1 year",
    durationMonths: 12,
    description: "Premium training package with maximum discounts",
    features: [
      // "50% on Discount Training Fee.",
      "Starter Package",
      "15 months validity on both CCNA and Cybersecurity Associate certification exams vouchers.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 1, // Single payment, no installments
      firstPayment: 50000000,
      subsequentPayment: 0,
      intervalMonths: 0,
    },
  },
  silver: {
    id: "silver",
    name: "Silver Plan",
    amount: 55000000, // ₦550,000 in kobo (bi-annual: 2 payments)
    currency: "NGN",
    price: "₦550,000.00",

    headerBg: "bg-[#4a4a4a]",
    cardBg: "bg-[#d9d9d9]",
    discount: 45,
    duration: "6 months",
    durationMonths: 6,
    description: "Enhanced training package with substantial discounts",
    features: [
      // "45% on Discount Training Fee.",
      "15 months validity on both CCNA and Cybersecurity Associate certification exams vouchers.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 2, // Two installments
      firstPayment: 27500000, // ₦275,000 in kobo
      subsequentPayment: 27500000, // ₦275,000 in kobo
      intervalMonths: 6, // Pay every 6 months
    },
  },
  bronze: {
    id: "bronze",
    name: "Bronze Plan",
    amount: 60000000, // ₦600,000 in kobo (quarterly: 4 payments)
    currency: "NGN",
    price: "₦600,000.00",
    headerBg: "bg-[#6b3a1f]",
    cardBg: "bg-[#e8cfa8]",
    discount: 40,
    duration: "3 months",
    durationMonths: 3,
    description: "Comprehensive training package with competitive discounts",
    features: [
      // "40% on Discount Training Fee.",
      "15 months validity on both CCNA and Cybersecurity Associate certification exams vouchers.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 4, // Four quarterly installments
      firstPayment: 15000000, // ₦150,000 in kobo
      subsequentPayment: 15000000, // ₦150,000 in kobo
      intervalMonths: 3, // Pay every 3 months
    },
  },
};

export const SIWES_PAYMENT_PLANS: Record<string, PaymentPlanConfig> = {
  gold: {
    id: "gold-siwes",
    name: "Gold Plan (IT & SIWES)",
    amount: 80000000,
    currency: "NGN",
    price: "₦800,000.00",
    headerBg: "bg-[#7a5c1e]",
    cardBg: "bg-[#f5e9c8]",
    discount: 50,
    duration: "1 year",
    durationMonths: 12,
    description: "Premium training package with maximum discounts",
    features: [
      // "50% on Discount Training Fee.",
      "Starter Package",
      "15 months validity on both CCNA and Cybersecurity Associate certification exams vouchers.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 1,
      firstPayment: 80000000,
      subsequentPayment: 0,
      intervalMonths: 0,
    },
  },
  silver: {
    id: "silver-siwes",
    name: "Silver Plan (IT & SIWES)",
    amount: 85000000,
    currency: "NGN",
    price: "₦850,000.00",
    headerBg: "bg-[#4a4a4a]",
    cardBg: "bg-[#d9d9d9]",
    discount: 45,
    duration: "6 months",
    durationMonths: 6,
    description: "Enhanced training package with substantial discounts",
    features: [
      // "45% on Discount Training Fee.",
      // "Core Package",
      "15 months validity on both CCNA and Cybersecurity Associate certification exams vouchers.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 2,
      firstPayment: 42500000,
      subsequentPayment: 42500000,
      intervalMonths: 6,
    },
  },
  bronze: {
    id: "bronze-siwes",
    name: "Bronze Plan (IT & SIWES)",
    amount: 90000000,
    currency: "NGN",
    price: "₦900,000.00",
    headerBg: "bg-[#6b3a1f]",
    cardBg: "bg-[#e8cfa8]",
    discount: 40,
    duration: "3 months",
    durationMonths: 3,
    description: "Comprehensive training package with competitive discounts",
    features: [
      // "40% on Discount Training Fee.",
      // "Basic Package",
      "15 months validity on both CCNA and Cybersecurity Associate certification exams vouchers.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 4,
      firstPayment: 22500000,
      subsequentPayment: 22500000,
      intervalMonths: 3,
    },
  },
};


export const POST_SECONDARY_PAYMENT_PLANS: Record<string, PaymentPlanConfig> = {
  gold: {
    id: "gold",
    name: "Gold Plan",
    amount: 50000000,
    currency: "NGN",
    price: "₦500,000.00",
    headerBg: "bg-[#7a5c1e]",
    cardBg: "bg-[#f5e9c8]",
    discount: 50,
    duration: "1 year",
    durationMonths: 12,
    description: "Premium post-secondary training package with maximum discounts",
    features: [
      // "50% on Discount Training Fee.",
      "Starter Package",
      // "15 months validity on the 58% discount exam voucher.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 1,
      firstPayment: 50000000,
      subsequentPayment: 0,
      intervalMonths: 0,
    },
  },
  silver: {
    id: "silver",
    name: "Silver Plan",
    amount: 60000000,
    currency: "NGN",
    price: "₦600,000.00",
    headerBg: "bg-[#4a4a4a]",
    cardBg: "bg-[#d9d9d9]",
    discount: 45,
    duration: "6 months",
    durationMonths: 6,
    description: "Enhanced post-secondary training package with substantial discounts",
    features: [
      // "45% on Discount Training Fee.",
      // "Core Package",
      // "15 months validity on the 58% discount exam voucher.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 2,
      firstPayment: 30000000,
      subsequentPayment: 30000000,
      intervalMonths: 6,
    },
  },
  bronze: {
    id: "bronze",
    name: "Bronze Plan",
    amount: 70000000,
    currency: "NGN",
    price: "₦700,000.00",
    headerBg: "bg-[#6b3a1f]",
    cardBg: "bg-[#e8cfa8]",
    discount: 40,
    duration: "3 months",
    durationMonths: 3,
    description: "Comprehensive post-secondary training package with competitive discounts",
    features: [
      // "40% on Discount Training Fee.",
      // "Basic Package",
      // "15 months validity on the 58% discount exam voucher.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 4,
      firstPayment: 17500000,
      subsequentPayment: 17500000,
      intervalMonths: 3,
    },
  },
};

/**
 * Graduate plans. Own ids (*-graduate) so they never clash with Online's gold/silver/bronze.
 * Features match the Online plans. `discount` is 0: it's the old "% on Discount Training Fee"
 * figure (no longer advertised, never used to price anything, stored only as payment.planDiscount),
 * and Graduate has no list price it's discounted from.
 */
export const GRADUATE_PAYMENT_PLANS: Record<string, PaymentPlanConfig> = {
  gold: {
    id: "gold-graduate",
    name: "Gold Plan (Graduate)",
    amount: 100000000, // ₦1,000,000 in kobo (one payment)
    currency: "NGN",
    price: "₦1,000,000.00",
    headerBg: "bg-[#7a5c1e]",
    cardBg: "bg-[#f5e9c8]",
    discount: 0,
    duration: "1 year",
    durationMonths: 12,
    description: "Premium graduate training package in one payment",
    features: [
      "Starter Package",
      "15 months validity on both CCNA and Cybersecurity Associate certification exams vouchers.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 1,
      firstPayment: 100000000,
      subsequentPayment: 0,
      intervalMonths: 0,
    },
  },
  silver: {
    id: "silver-graduate",
    name: "Silver Plan (Graduate)",
    amount: 105000000, // ₦1,050,000 in kobo (2 payments)
    currency: "NGN",
    price: "₦1,050,000.00",
    headerBg: "bg-[#4a4a4a]",
    cardBg: "bg-[#d9d9d9]",
    discount: 0,
    duration: "6 months",
    durationMonths: 6,
    description: "Graduate training package in two payments",
    features: [
      "15 months validity on both CCNA and Cybersecurity Associate certification exams vouchers.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 2,
      firstPayment: 52500000, // ₦525,000
      subsequentPayment: 52500000,
      intervalMonths: 6,
    },
  },
  bronze: {
    id: "bronze-graduate",
    name: "Bronze Plan (Graduate)",
    amount: 120000000, // ₦1,200,000 in kobo (4 payments)
    currency: "NGN",
    price: "₦1,200,000.00",
    headerBg: "bg-[#6b3a1f]",
    cardBg: "bg-[#e8cfa8]",
    discount: 0,
    duration: "3 months",
    durationMonths: 3,
    description: "Graduate training package in four payments",
    features: [
      "15 months validity on both CCNA and Cybersecurity Associate certification exams vouchers.",
      "1 year after training support.",
      "Exit package",
    ],
    installments: {
      count: 4,
      firstPayment: 30000000, // ₦300,000
      subsequentPayment: 30000000,
      intervalMonths: 3,
    },
  },
};

// Keep PAYMENT_PLANS as alias for backward compatibility
export const PAYMENT_PLANS = ONLINE_PAYMENT_PLANS;

export type PlanType = "online" | "siwes" | "postSecondary" | "graduate";

const PLANS_BY_TYPE: Record<PlanType, Record<string, PaymentPlanConfig>> = {
  online: ONLINE_PAYMENT_PLANS,
  siwes: SIWES_PAYMENT_PLANS,
  postSecondary: POST_SECONDARY_PAYMENT_PLANS,
  graduate: GRADUATE_PAYMENT_PLANS,
};

// Utility function to get plan by ID
export function getStaticPlanById(
  planId: string,
 planType: PlanType = "online"
): PaymentPlanConfig | null {
  const plans = PLANS_BY_TYPE[planType] ?? ONLINE_PAYMENT_PLANS;
  return plans[planId] || null;
}

// Utility function to get all plans
export function getStaticAllPlans( planType: PlanType = "online"
): PaymentPlanConfig[] {
  const plans = PLANS_BY_TYPE[planType] ?? ONLINE_PAYMENT_PLANS;
  return Object.values(plans);
}

// Utility function to calculate plan expiry date
export function calculatePlanExpiryDate(
  planId: string,
  startDate: Date = new Date(),
   planType: PlanType = "online"
): Date {
  const expiryDate = new Date(startDate);
  const plan = getStaticPlanById(planId.toLowerCase(), planType);

  if (!plan) {
    // Default to 1 year if unknown plan
    expiryDate.setFullYear(expiryDate.getFullYear() + 1);
    return expiryDate;
  }

  // Use durationMonths for accurate calculation
  expiryDate.setMonth(expiryDate.getMonth() + plan.durationMonths);
  return expiryDate;
}

// Utility function to calculate next payment due date based on installment number
export function calculateNextPaymentDate(
  planId: string,
  startDate: Date = new Date(),
  installmentNumber: number = 2,
 planType: PlanType = "online"
): Date {
  const nextDate = new Date(startDate);
  // const plan = PAYMENT_PLANS[planId.toLowerCase()];
  const plan = getStaticPlanById(planId.toLowerCase(), planType);

  if (!plan || plan.installments.count === 1) {
    // No next payment for single-payment plans
    return nextDate;
  }

  // Calculate next payment date based on interval
  const monthsToAdd =
    plan.installments.intervalMonths * (installmentNumber - 1);
  nextDate.setMonth(nextDate.getMonth() + monthsToAdd);

  return nextDate;
}
