/**
 * Paystack helpers. Checkout configs are built on the server in
 * actions/payment/checkout.actions.ts (amounts from payment-plans.ts, subaccount from env).
 */

/**
 * Generate a unique payment reference
 * Format: TRAN{YEAR}{DAY}{MONTH}{5_RANDOM_CHARS}
 */
export function generatePaymentReference(): string {
  const now = new Date();
  const year = now.getFullYear().toString();
  const month = (now.getMonth() + 1).toString().padStart(2, "0");
  const day = now.getDate().toString().padStart(2, "0");

  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let randomChars = "";
  for (let i = 0; i < 5; i++) {
    randomChars += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  return `TRAN${year}${day}${month}${randomChars}`;
}

/**
 * Validate Paystack public key
 */
export function validatePaystackConfig(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;

  if (!publicKey) {
    console.error("❌ Paystack public key not configured");
    return false;
  }

  if (!publicKey.startsWith("pk_")) {
    console.error("❌ Invalid Paystack public key format");
    return false;
  }

  return true;
}

/**
 * Format amount from kobo to naira
 */
export function formatAmountFromKobo(amountInKobo: number): string {
  return `₦${(amountInKobo / 100).toLocaleString()}`;
}

/**
 * Convert naira to kobo
 */
export function convertToKobo(amountInNaira: number): number {
  return Math.round(amountInNaira * 100);
}

/**
 * Get Paystack transaction status color
 */
export function getTransactionStatusColor(status: string): string {
  const statusMap: Record<string, string> = {
    success: "green",
    failed: "red",
    abandoned: "orange",
    pending: "yellow",
  };

  return statusMap[status.toLowerCase()] || "gray";
}
