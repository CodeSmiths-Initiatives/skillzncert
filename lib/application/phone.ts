/**
 * Nigerian phone numbers. Strapi stores `phoneNumber` as exactly 10 digits without the
 * leading 0 (schema regex ^[0-9]{10}$, e.g. "8031234567"); `numberForData` the same.
 * Accepts "08031234567" (11 digits, leading 0), "8031234567" (10 digits), or the
 * country code form "+2348031234567" / "2348031234567"; spaces and dashes are ignored.
 */
export const PHONE_ERROR =
  "Enter a Nigerian number like 08031234567, 8031234567 or +234 803 123 4567.";

export function normalisePhone(input: string): string | null {
  const digits = input.replace(/[\s-]/g, "");
  if (/^0\d{10}$/.test(digits)) return digits.slice(1);
  if (/^\+?234[1-9]\d{9}$/.test(digits)) return digits.replace(/^\+?234/, "");
  if (/^[1-9]\d{9}$/.test(digits)) return digits;
  return null;
}

/** "8031234567" → "0803 123 4567" for display. */
export function formatPhone(stored: string): string {
  const n = normalisePhone(stored);
  if (!n) return stored;
  const local = `0${n}`;
  return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
}
