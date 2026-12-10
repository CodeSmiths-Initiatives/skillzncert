/**
 * Admin "Add enrollee" and "Edit profile": the same fields and rules as the application form
 * (lib/application/validation.ts), shared by the browser form and its server actions.
 */
import { EMAIL_REGEX } from "@/lib/auth/validation";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import type { ApplicationFiles, ApplicationForm, ClassMode, PreferredTime, WeekDay } from "@/lib/types/application.types";
import { EMPTY_FORM, WEEK_DAYS } from "./fields";
import { validateApplication, type ApplicationErrors } from "./validation";

export type EnrolleeMode = "add" | "edit";

export type EnrolleeProfile = {
  documentId: string;
  id: number;
  form: ApplicationForm;
  email: string;
  hasAccount: boolean;
  isPaymentDone: boolean;
  batchName: string | null;
  planName: string | null;
  createdAt: string;
  passportUrl: string | null;
  schoolIdCardUrl: string | null;
  placementLetterUrl: string | null;
};

export const SET_PASSWORD_EMAIL_FAILED =
  "Account created, but the email couldn't be sent. Ask the student to use Forgot password on the login page.";

export type AddEnrolleeResult = {
  documentId: string | null;
  name: string;
  email: string;
  /** false: account created, but the set-password email couldn't be sent. */
  emailSent: boolean;
};

const TEXT_KEYS = [
  "firstName",
  "lastName",
  "phoneNumber",
  "address",
  "state",
  "country",
  "preferredLanguage",
  "yearOfStudy",
  "previousCertification",
  "universityAttending",
  "netacadId",
  "preferredNetwork",
  "numberForData",
  "referralCode",
  "currentEducationLevel",
  "highestQualification",
  "preferredStartDate",
  "dateOfBirth",
] as const;

/** Reads the FormData built by buildEnrollmentFormData back into a form (server side). */
export function formFromFormData(fd: FormData): ApplicationForm {
  const text = (k: string) => {
    const v = fd.get(`data[${k}]`);
    return typeof v === "string" ? v.slice(0, 500) : "";
  };
  const form: ApplicationForm = { ...EMPTY_FORM };
  for (const k of TEXT_KEYS) (form as Record<string, unknown>)[k] = text(k);
  form.hasNetacadAccount = text("hasNetacadAccount") === "true";
  form.classMode = (["Online", "Physical", "Hybrid"].includes(text("classMode")) ? text("classMode") : "") as ClassMode | "";
  form.preferredTime = (["Morning Batch", "Noon Batch", "Evening Batch"].includes(text("preferredTime")) ? text("preferredTime") : "") as
    | PreferredTime
    | "";
  form.preferredDays = text("preferredDays")
    .split(",")
    .filter((d): d is WeekDay => (WEEK_DAYS as string[]).includes(d));
  return form;
}

export function emailError(email: string): string | undefined {
  if (!email.trim()) return "Enter the student's email address.";
  if (!EMAIL_REGEX.test(email.trim()) || email.length > 120) return "Enter a valid email address, like name@example.com.";
}

/**
 * The application form's rules. Editing: documents already on file may stay, and a start date
 * that wasn't changed isn't re-checked against "from next week".
 */
export function validateEnrollee(
  form: ApplicationForm,
  files: ApplicationFiles,
  mode: EnrolleeMode,
  initial?: ApplicationForm | null
): ApplicationErrors {
  const errors = validateApplication(form, files);
  if (mode === "edit") {
    if (!files.passport) delete errors.passport;
    if (!files.schoolIdCard) delete errors.schoolIdCard;
    if (!files.placementLetter) delete errors.placementLetter;
    if (initial && form.preferredStartDate && form.preferredStartDate === initial.preferredStartDate) delete errors.preferredStartDate;
    // A saved category that's since been switched off (Graduate) can be kept, just not newly chosen
    if (initial && form.currentEducationLevel && form.currentEducationLevel === initial.currentEducationLevel) delete errors.currentEducationLevel;
  }
  return errors;
}

export const FIELD_LABELS: Record<string, string> = {
  firstName: "first name",
  lastName: "last name",
  phoneNumber: "phone",
  address: "address",
  state: "state",
  country: "country",
  preferredLanguage: "language",
  yearOfStudy: "year of study",
  previousCertification: "previous certification",
  universityAttending: "institution",
  hasNetacadAccount: "NetAcad account",
  netacadId: "NetAcad ID",
  preferredNetwork: "data network",
  numberForData: "data number",
  referralCode: "referral code",
  currentEducationLevel: "category",
  highestQualification: "qualification",
  classMode: "class mode",
  preferredTime: "time of day",
  preferredDays: "days",
  preferredStartDate: "start date",
  dateOfBirth: "date of birth",
  passport: "passport photo",
  schoolIdCard: "school ID",
  placementLetter: "placement letter",
};

/** Keys whose values differ (for the audit log: names only, never values). */
export function changedKeys(before: ApplicationForm, after: ApplicationForm): string[] {
  const keys = Object.keys(after) as (keyof ApplicationForm)[];
  return keys.filter((k) => {
    if (!NEW_FEATURES_ENABLED && ["highestQualification", "classMode", "preferredTime", "preferredDays", "preferredStartDate", "dateOfBirth"].includes(k)) {
      return false;
    }
    return JSON.stringify(before[k] ?? "") !== JSON.stringify(after[k] ?? "");
  });
}
