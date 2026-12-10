import { GRADUATE_PLANS_ENABLED, NEW_FEATURES_ENABLED } from "@/lib/config/features";
import type { ApplicationFiles, ApplicationForm } from "@/lib/types/application.types";
import { FILE_RULES, GRADUATE_CATEGORY, SIWES_CATEGORY } from "./fields";
import { PHONE_ERROR, normalisePhone } from "./phone";

/**
 * Same rules as the original onboarding form, with readable messages.
 * Names additionally allow 2–20 letters to match the Strapi schema (so Strapi never
 * rejects a name the form accepted). New-feature fields are only checked when the flag is on.
 */
export type ApplicationErrorKey = keyof ApplicationForm | keyof ApplicationFiles;
export type ApplicationErrors = Partial<Record<ApplicationErrorKey, string>>;

function name(value: string, label: string): string | undefined {
  if (!value.trim()) return `Enter your ${label.toLowerCase()}.`;
  if (value.includes(" ")) return `${label} can't contain spaces. Use one name only.`;
  if (/\d/.test(value)) return `${label} can't contain numbers.`;
  if (!/^[a-zA-Z]+$/.test(value)) return `${label} can only contain letters (A–Z).`;
  if (value.length < 2 || value.length > 20) return `${label} must be 2–20 letters long.`;
}

function phone(value: string, what: string): string | undefined {
  if (!value.trim()) return `Enter ${what}.`;
  if (!normalisePhone(value)) return PHONE_ERROR;
}

function year(value: string): string | undefined {
  if (!value.trim()) return;
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 4) return "Enter a 4-digit year, like 2024.";
  const n = parseInt(digits, 10);
  if (n < 1900 || n > 2100) return "Enter a year between 1900 and 2100.";
}

export function fileError(kind: keyof ApplicationFiles, file: File | null): string | undefined {
  const rule = FILE_RULES[kind];
  if (!file) return undefined;
  if (!(rule.types as readonly string[]).includes(file.type)) {
    return `${rule.label}: please upload a ${rule.typeLabel}.`;
  }
  if (file.size > rule.maxBytes) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `${rule.label} is ${mb}MB. Please upload a file under ${rule.maxBytes / (1024 * 1024)}MB.`;
  }
}

/** yyyy-mm-dd for a date in local time. */
export function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function minStartDate(today = new Date()): string {
  const d = new Date(today);
  d.setDate(d.getDate() + 7);
  return isoDate(d);
}

export function maxDateOfBirth(today = new Date()): string {
  const d = new Date(today);
  d.setFullYear(d.getFullYear() - 14);
  return isoDate(d);
}

export function needsPlacementLetter(form: ApplicationForm): boolean {
  return NEW_FEATURES_ENABLED && form.currentEducationLevel === SIWES_CATEGORY;
}

export function validateApplication(form: ApplicationForm, files: ApplicationFiles): ApplicationErrors {
  const e: ApplicationErrors = {
    currentEducationLevel: !form.currentEducationLevel
      ? "Choose the category that describes you."
      : form.currentEducationLevel === GRADUATE_CATEGORY && !GRADUATE_PLANS_ENABLED
        ? "Graduate isn't open for applications yet. Please choose another category."
        : undefined,
    firstName: name(form.firstName, "First name"),
    lastName: name(form.lastName, "Last name"),
    phoneNumber: phone(form.phoneNumber, "your WhatsApp number"),
    address: form.address.trim() ? undefined : "Enter your residential address.",
    country: form.country ? undefined : "Select your country.",
    state: form.state ? undefined : "Select your state.",
    yearOfStudy: year(form.yearOfStudy),
    preferredNetwork: form.preferredNetwork ? undefined : "Choose the network for your free data.",
    numberForData: phone(form.numberForData, "the number for your free data"),
    passport: files.passport ? fileError("passport", files.passport) : "Upload your passport photograph.",
    schoolIdCard: files.schoolIdCard ? fileError("schoolIdCard", files.schoolIdCard) : "Upload your school ID card.",
  };

  if (NEW_FEATURES_ENABLED) {
    e.highestQualification = form.highestQualification ? undefined : "Select your highest academic qualification.";
    e.classMode = form.classMode ? undefined : "Choose how you'll attend classes.";
    e.preferredTime = form.preferredTime ? undefined : "Choose a time of day.";
    e.preferredDays = form.preferredDays.length >= 2 ? undefined : "Pick at least two days.";
    e.preferredStartDate = !form.preferredStartDate
      ? "Choose a preferred start date."
      : form.preferredStartDate < minStartDate()
        ? "Choose a date from next week onwards."
        : undefined;
    e.dateOfBirth =
      form.dateOfBirth && form.dateOfBirth > maxDateOfBirth() ? "You must be at least 14 years old." : undefined;
    if (needsPlacementLetter(form)) {
      e.placementLetter = files.placementLetter
        ? fileError("placementLetter", files.placementLetter)
        : "Upload your SIWES / IT placement letter.";
    }
  }

  return Object.fromEntries(Object.entries(e).filter(([, v]) => v)) as ApplicationErrors;
}
