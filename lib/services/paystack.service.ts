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
