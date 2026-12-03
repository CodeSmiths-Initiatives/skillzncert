/**
 * Auth form validation — the same rules the forms used before Module 3,
 * collected in one place with readable messages.
 */
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USERNAME_REGEX = /^(?!_)(?!.*__)[A-Za-z0-9_]{3,15}(?<!_)$/;
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_]).{8,15}$/;

export const MESSAGES = {
  emailRequired: "Enter your email address.",
  identifierRequired: "Enter your email or username.",
  emailInvalid: "Enter a valid email address, like name@example.com.",
  passwordRequired: "Enter your password.",
  username:
    "Use 3–15 letters, numbers or underscores. It can't start or end with an underscore or contain two in a row.",
  password:
    "Use 8–15 characters with an uppercase letter, a lowercase letter, a number and a symbol (@ $ ! % * ? & _).",
  confirm: "The two passwords don't match.",
  terms: "Please accept the Terms of Service to continue.",
  code: "Enter the reset code from your email.",
} as const;

export function validateEmail(email: string): string | undefined {
  if (!email.trim()) return MESSAGES.emailRequired;
  if (!EMAIL_REGEX.test(email.trim())) return MESSAGES.emailInvalid;
}

export function passwordChecks(password: string) {
  return {
    length: password.length >= 8 && password.length <= 15,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: /[@$!%*?&_]/.test(password),
  };
}

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean);
}
