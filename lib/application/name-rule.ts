/**
 * Same rule as Strapi's enrollment firstName/lastName: letters, hyphens and apostrophes,
 * starting and ending with a letter, 2–40 characters ("Ade-Ola", "O'Brien").
 */
export const NAME_MAX_LENGTH = 40;
const NAME_PATTERN = /^[A-Za-z][A-Za-z'-]{0,38}[A-Za-z]$/;

export function nameError(value: string, label: string): string | undefined {
  const v = value.trim();
  if (!v) return `Enter your ${label.toLowerCase()}.`;
  if (/\s/.test(v)) return `${label} can't contain spaces. Use one name only.`;
  if (/\d/.test(v)) return `${label} can't contain numbers.`;
  if (v.length < 2 || v.length > NAME_MAX_LENGTH) return `${label} must be 2–${NAME_MAX_LENGTH} characters long.`;
  if (!NAME_PATTERN.test(v)) {
    return `${label} can only contain letters, hyphens (-) and apostrophes ('), and must start and end with a letter.`;
  }
}
