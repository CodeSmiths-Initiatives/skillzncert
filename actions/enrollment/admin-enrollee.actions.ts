"use server";

/**
 * Admin: add a student who signed up at the office or by phone, and edit a student's profile.
 * Same fields and rules as the application form (lib/application/admin-enrollee.ts).
 *
 * Adding: Strapi's enrollment `create` only accepts a logged-in student (it attaches
 * ctx.state.user), so the account is created through the normal sign-up endpoint with a random
 * password nobody sees, the application is submitted with the new student's own session (exactly
 * like applying themselves), then Strapi's forgot-password email lets them set a password.
 * Editing: written with strapiWriteToken(). Every call checks requireAdmin().
 */

import { revalidatePath } from "next/cache";
import { logAuditAction } from "@/actions/audit/audit.actions";
import { requireAdmin } from "@/lib/auth/guards";
import { adminReadToken } from "@/lib/auth/admin-token";
import {
  FIELD_LABELS,
  changedKeys,
  emailError,
  formFromFormData,
  validateEnrollee,
  type AddEnrolleeResult,
  type EnrolleeProfile,
} from "@/lib/application/admin-enrollee";
import { EMPTY_FORM, WEEK_DAYS } from "@/lib/application/fields";
import { buildEnrollmentFormData } from "@/lib/application/payload";
import { formatPhone, normalisePhone } from "@/lib/application/phone";
import { fileError } from "@/lib/application/validation";
import { ADMIN_TOOLS_ENABLED, ADMIN_TOOLS_OFF, NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { fetchOwnEnrollment } from "@/lib/payments/own-enrollment";
import { hasServerToken, strapiWriteToken } from "@/lib/payments/strapi-token";
import { requestPasswordReset } from "@/lib/services/auth.service";
import { submitEnrollment } from "@/lib/services/enrollment.service";
import { fetchSessions, saveSemesterRecords } from "@/lib/services/semester.service";
import { SEMESTERS, newRecord } from "@/lib/semester/semesters";
import type { ApplicationFileKind, ApplicationFiles, ApplicationForm, WeekDay } from "@/lib/types/application.types";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

const UNREACHABLE = "We couldn't reach the server. Check your connection and try again.";
const DOC_ID = /^[A-Za-z0-9]{6,64}$/;
const NEW_KEYS = ["highestQualification", "classMode", "preferredTime", "preferredDays", "preferredStartDate", "dateOfBirth"] as const;

/* ---------- Reading ---------- */

type RawEnrollment = Record<string, unknown> & {
  id: number;
  documentId: string;
  user?: { id?: number; email?: string } | null;
  passport?: { url?: string } | null;
  schoolIdCard?: { url?: string } | null;
  placementLetter?: { url?: string } | null;
};

async function fetchRaw(documentId: string, token: string): Promise<RawEnrollment | null> {
  const res = await fetch(`${process.env.STRAPI_URL}/api/enrollments/${encodeURIComponent(documentId)}?populate=*`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Enrollment lookup failed: ${res.status}`);
  return ((await res.json())?.data as RawEnrollment | undefined) ?? null;
}

function str(v: unknown): string {
  return v == null ? "" : String(v);
}

function formFromRaw(e: RawEnrollment): ApplicationForm {
  const days = Array.isArray(e.preferredDays) ? e.preferredDays : typeof e.preferredDays === "string" ? e.preferredDays.split(",") : [];
  return {
    ...EMPTY_FORM,
    firstName: str(e.firstName),
    lastName: str(e.lastName),
    phoneNumber: e.phoneNumber ? formatPhone(str(e.phoneNumber)) : "",
    address: str(e.address),
    state: str(e.state),
    country: str(e.country),
    preferredLanguage: str(e.preferredLanguage),
    yearOfStudy: str(e.yearOfStudy),
    previousCertification: str(e.previousCertification),
    universityAttending: str(e.universityAttending),
    hasNetacadAccount: Boolean(e.hasNetacadAccount),
    netacadId: str(e.netacadId),
    preferredNetwork: str(e.preferredNetwork),
    numberForData: e.numberForData ? formatPhone(str(e.numberForData)) : "",
    referralCode: str(e.referralCode),
    currentEducationLevel: str(e.currentEducationLevel),
    highestQualification: str(e.highestQualification),
    classMode: (str(e.classMode) as ApplicationForm["classMode"]) || "",
    preferredTime: (str(e.preferredTime) as ApplicationForm["preferredTime"]) || "",
    preferredDays: days.filter((d): d is WeekDay => (WEEK_DAYS as string[]).includes(String(d))),
    preferredStartDate: str(e.preferredStartDate).slice(0, 10),
    dateOfBirth: str(e.dateOfBirth).slice(0, 10),
  };
}

function toProfile(e: RawEnrollment): EnrolleeProfile {
  return {
    documentId: e.documentId,
    id: e.id,
    form: formFromRaw(e),
    email: e.user?.email ?? "",
    hasAccount: Boolean(e.user?.id),
    isPaymentDone: Boolean(e.isPaymentDone),
    batchName: (e.batchName as string | null) ?? null,
    planName: (e.planName as string | null) ?? null,
    createdAt: str(e.createdAt),
    passportUrl: e.passport?.url ?? null,
    schoolIdCardUrl: e.schoolIdCard?.url ?? null,
    placementLetterUrl: e.placementLetter?.url ?? null,
  };
}

export async function getEnrolleeProfileAction(documentId: unknown): Promise<Result<EnrolleeProfile>> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, message: guard.message };
  if (typeof documentId !== "string" || !DOC_ID.test(documentId)) return { ok: false, message: "We couldn't find that student." };
  try {
    const raw = await fetchRaw(documentId, adminReadToken(guard.token));
    if (!raw) return { ok: false, message: "We couldn't find that student. Refresh the list and try again." };
    return { ok: true, data: toProfile(raw) };
  } catch (error) {
    console.error("[admin enrollee] read", error);
    return { ok: false, message: UNREACHABLE };
  }
}

/* ---------- Shared checks ---------- */

function filesFrom(fd: FormData): ApplicationFiles {
  const f = (k: string) => {
    const v = fd.get(`files.${k}`);
    return v instanceof File && v.size > 0 ? v : null;
  };
  return { passport: f("passport"), schoolIdCard: f("schoolIdCard"), placementLetter: f("placementLetter") };
}

function firstError(errors: Record<string, string | undefined>): string | null {
  const first = Object.entries(errors).find(([, v]) => v);
  if (!first) return null;
  const [key, message] = first;
  // The form words its messages for applicants ("your …"); here name the field for the admin
  return message!.includes("your") ? `Check the student's ${FIELD_LABELS[key] ?? key} and try again.` : message!;
}

/** Strapi validation details → "Check the student's phone and state." */
function strapiFieldsMessage(details: unknown, fallback: string): string {
  const errors = (details as { errors?: { path?: (string | number)[] }[] } | undefined)?.errors;
  const fields = Array.isArray(errors) ? [...new Set(errors.map((e) => FIELD_LABELS[String(e.path?.[0] ?? "")]).filter(Boolean))] : [];
  if (!fields.length) return fallback;
  const list = fields.length === 1 ? fields[0] : `${fields.slice(0, -1).join(", ")} and ${fields.at(-1)}`;
  return `Strapi didn't accept the student's ${list}. Check ${fields.length === 1 ? "it" : "them"} and try again.`;
}

/* ---------- Edit ---------- */

/** Compare phone numbers in their stored form (the form shows "0803 123 4567"). */
function normalisedPhones(f: ApplicationForm): ApplicationForm {
  return { ...f, phoneNumber: normalisePhone(f.phoneNumber) ?? f.phoneNumber, numberForData: normalisePhone(f.numberForData) ?? f.numberForData };
}

async function upload(file: File, token: string): Promise<number> {
  const body = new FormData();
  body.append("files", file, file.name);
  const res = await fetch(`${process.env.STRAPI_URL}/api/upload`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
  const id = (await res.json())?.[0]?.id;
  if (!id) throw new Error("Upload returned no id");
  return id;
}

export async function adminUpdateEnrolleeAction(documentId: unknown, fd: FormData): Promise<Result<EnrolleeProfile>> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, message: guard.message };
  if (typeof documentId !== "string" || !DOC_ID.test(documentId) || !(fd instanceof FormData)) {
    return { ok: false, message: "We couldn't find that student." };
  }
  const token = strapiWriteToken(guard.token);

  let current: RawEnrollment | null;
  try {
    current = await fetchRaw(documentId, token);
  } catch (error) {
    console.error("[admin enrollee] read before update", error);
    return { ok: false, message: UNREACHABLE };
  }
  if (!current) return { ok: false, message: "We couldn't find that student. Refresh the list and try again." };
  const before = formFromRaw(current);

  const form = formFromFormData(fd);
  const files = filesFrom(fd);
  for (const kind of ["passport", "schoolIdCard", "placementLetter"] as ApplicationFileKind[]) {
    const err = fileError(kind, files[kind]);
    if (err) return { ok: false, message: err };
  }
  const invalid = firstError(validateEnrollee(form, files, "edit", before));
  if (invalid) return { ok: false, message: invalid };

  const data: Record<string, unknown> = {
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    phoneNumber: normalisePhone(form.phoneNumber),
    address: form.address.trim(),
    state: form.state,
    country: form.country,
    preferredLanguage: form.preferredLanguage,
    currentEducationLevel: form.currentEducationLevel,
    yearOfStudy: form.yearOfStudy.trim() ? parseInt(form.yearOfStudy.replace(/\D/g, ""), 10) : null,
    previousCertification: form.previousCertification.trim(),
    universityAttending: form.universityAttending.trim(),
    hasNetacadAccount: form.hasNetacadAccount,
    netacadId: form.hasNetacadAccount ? form.netacadId.trim() : "",
    preferredNetwork: form.preferredNetwork,
    numberForData: normalisePhone(form.numberForData),
    referralCode: form.referralCode.trim(),
  };
  if (NEW_FEATURES_ENABLED) {
    for (const k of NEW_KEYS) data[k] = k === "preferredDays" ? form.preferredDays : form[k] || null;
  }

  try {
    if (files.passport) data.passport = await upload(files.passport, token);
    if (files.schoolIdCard) data.schoolIdCard = await upload(files.schoolIdCard, token);
    if (NEW_FEATURES_ENABLED && files.placementLetter) data.placementLetter = await upload(files.placementLetter, token);
  } catch (error) {
    console.error("[admin enrollee] upload", error);
    return { ok: false, message: "We couldn't upload the new document. Check it's a JPG or PNG under 1MB (placement letter: PDF, JPG or PNG under 2MB) and try again. Nothing was changed." };
  }

  let updated: RawEnrollment;
  try {
    const res = await fetch(`${process.env.STRAPI_URL}/api/enrollments/${encodeURIComponent(documentId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ data }),
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error("[admin enrollee] update", res.status, json?.error?.message, json?.error?.details);
      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          message: hasServerToken()
            ? "Strapi didn't allow this change. Ask the administrator to check the server token's permissions."
            : "Strapi didn't allow this change. Ask the administrator to check that admin accounts can update enrollments.",
        };
      }
      return { ok: false, message: strapiFieldsMessage(json?.error?.details, "We couldn't save the changes. Check the details and try again.") };
    }
    updated = (await fetchRaw(documentId, token)) ?? current;
  } catch (error) {
    console.error("[admin enrollee] update", error);
    return { ok: false, message: UNREACHABLE };
  }

  const changed = [
    ...changedKeys(normalisedPhones(before), normalisedPhones(form)).map((k) => FIELD_LABELS[k] ?? k),
    ...(["passport", "schoolIdCard", "placementLetter"] as const).filter((k) => files[k]).map((k) => FIELD_LABELS[k]),
  ];
  const name = `${form.firstName} ${form.lastName}`.trim();
  await logAuditAction({
    action: "enrollment_updated",
    entityType: "enrollment",
    entityId: documentId,
    description: changed.length
      ? `Profile updated by ${guard.user.username}: ${name} (${changed.join(", ")})`
      : `Profile saved by ${guard.user.username}: ${name} (no changes)`,
    severity: "info",
    metadata: { changed, studentUserId: current.user?.id ?? null },
  });

  revalidatePath("/dashboard", "layout");
  return { ok: true, data: toProfile(updated) };
}

/* ---------- Add ---------- */

/** Cryptographically random, without modulo bias (bytes past the last full multiple are skipped). */
function randomString(length: number, chars: string): string {
  const limit = 256 - (256 % chars.length);
  let out = "";
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < limit && out.length < length) out += chars[b % chars.length];
    }
  }
  return out;
}

/** 3–15 characters, letters and digits (the sign-up form's username rule). */
function usernameFor(form: ApplicationForm): string {
  const base = `${form.firstName}${form.lastName}`.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) || "student";
  return `${base.padEnd(3, "x")}${randomString(4, "0123456789")}`;
}

/** Never shown or stored: the student sets their own password from the email. */
function throwawayPassword(): string {
  return `${randomString(28, "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789")}Aa1@`;
}

async function emailInUse(email: string, token: string): Promise<boolean | null> {
  try {
    const res = await fetch(`${process.env.STRAPI_URL}/api/users?filters[email][$eqi]=${encodeURIComponent(email)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null; // token can't list users: rely on the sign-up response
    const list = await res.json();
    return Array.isArray(list) && list.length > 0;
  } catch {
    return null;
  }
}

type Registered = { kind: "ok"; jwt: string | null; userId: number } | { kind: "taken" } | { kind: "error"; message: string };

async function register(username: string, email: string): Promise<Registered> {
  let res: Response;
  try {
    res = await fetch(`${process.env.STRAPI_URL}/api/auth/local/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password: throwawayPassword() }),
      cache: "no-store",
    });
  } catch {
    return { kind: "error", message: UNREACHABLE };
  }
  const json = await res.json().catch(() => ({}));
  if (res.ok && json?.user?.id) return { kind: "ok", jwt: json.jwt ?? null, userId: json.user.id };
  const raw = String(json?.error?.message ?? "");
  console.error("[admin enrollee] register", res.status, raw);
  if (/already taken|already exists/i.test(raw)) return { kind: "taken" };
  if (res.status === 429 || /too many/i.test(raw)) return { kind: "error", message: "Strapi limits how many accounts can be created in a short time. Wait a minute and try again." };
  if (/register action is currently disabled/i.test(raw)) return { kind: "error", message: "New accounts are switched off in Strapi, so the student can't be added. Ask the administrator to turn sign-ups back on." };
  if (/email/i.test(raw)) return { kind: "error", message: "Strapi didn't accept that email address. Check it and try again." };
  return { kind: "error", message: "We couldn't create the student's account. Please try again." };
}

export async function adminCreateEnrolleeAction(fd: FormData): Promise<Result<AddEnrolleeResult>> {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false, message: guard.message };
  if (!ADMIN_TOOLS_ENABLED) return { ok: false, message: ADMIN_TOOLS_OFF };
  if (!(fd instanceof FormData)) return { ok: false, message: "Please fill in the form and try again." };

  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const badEmail = emailError(email);
  if (badEmail) return { ok: false, message: badEmail };
  const form = formFromFormData(fd);
  const files = filesFrom(fd);
  const invalid = firstError(validateEnrollee(form, files, "add"));
  if (invalid) return { ok: false, message: invalid };
  const name = `${form.firstName} ${form.lastName}`.trim();
  // Flag only (mock): the semester they start in (transfer students start later)
  const startingSemester = NEW_FEATURES_ENABLED ? Number(fd.get("startingSemester") ?? 1) : 1;
  if (!Number.isInteger(startingSemester) || startingSemester < 1 || startingSemester > SEMESTERS) {
    return { ok: false, message: `Choose a starting semester between 1 and ${SEMESTERS}.` };
  }

  if (await emailInUse(email, adminReadToken(guard.token))) {
    return { ok: false, message: "A student with this email already exists. Search for them on Enrollees instead." };
  }

  // 1. Account (retry with a new username if only the username clashed)
  let account: Registered = { kind: "taken" };
  for (let i = 0; i < 3 && account.kind === "taken"; i++) account = await register(usernameFor(form), email);
  if (account.kind === "taken") return { ok: false, message: "A student with this email already exists. Search for them on Enrollees instead." };
  if (account.kind === "error") return { ok: false, message: account.message };
  const userId = account.userId;

  const audit = (description: string, severity: "info" | "warning", extra: Record<string, unknown> = {}) =>
    logAuditAction({
      action: "enrollment_created",
      entityType: "enrollment",
      entityId: String(extra.documentId ?? userId),
      description,
      severity,
      metadata: { addedBy: guard.user.username, studentUserId: userId, email, ...extra },
    });

  const sendSetPasswordEmail = async (): Promise<boolean> => {
    try {
      await requestPasswordReset(email);
      return true;
    } catch (error) {
      console.error("[admin enrollee] set-password email failed", email, error);
      return false;
    }
  };

  if (!account.jwt) {
    // Strapi requires email confirmation before first login, so we can't apply on their behalf
    await audit(`Account created by ${guard.user.username} for ${name}, but the application couldn't be added (email confirmation required)`, "warning");
    return {
      ok: false,
      message: "The account was created, but Strapi asks new accounts to confirm their email first, so the application couldn't be added. Ask the student to confirm their email and fill in the application form.",
    };
  }

  // 2. Application, submitted with the new student's own session (Strapi attaches it to them)
  const submitted = await submitEnrollment(buildEnrollmentFormData(form, files, NEW_FEATURES_ENABLED), account.jwt);
  if (!submitted.success) {
    console.error("[admin enrollee] enrollment", submitted.message, (submitted as { details?: unknown }).details);
    const sent = await sendSetPasswordEmail();
    await audit(`Account created by ${guard.user.username} for ${name}, but the application couldn't be saved`, "warning", { emailSent: sent });
    return {
      ok: false,
      message: `The account for ${email} was created, but the application details couldn't be saved. ${
        sent ? "We've emailed them a link to set a password" : "Ask them to use Forgot password on the login page"
      }, then they can fill in the application form themselves.`,
    };
  }

  let documentId: string | null = null;
  try {
    documentId = (await fetchOwnEnrollment(userId, account.jwt))?.documentId ?? null;
  } catch (error) {
    console.error("[admin enrollee] read new enrollment", error);
  }

  if (NEW_FEATURES_ENABLED) {
    try {
      // Semester data is saved with the admin's own login (the server token doesn't cover it)
      await saveSemesterRecords(guard.token, [newRecord(userId, new Date().toISOString(), await fetchSessions(guard.token), startingSemester, guard.user.username)]);
    } catch (error) {
      console.error("[admin enrollee] starting semester", error);
    }
  }

  // 3. Set-password email
  const emailSent = await sendSetPasswordEmail();
  await audit(
    `Added by ${guard.user.username}: ${name} (${email}), registered at the office${emailSent ? "" : ". Set-password email failed"}`,
    emailSent ? "info" : "warning",
    { documentId, emailSent, ...(NEW_FEATURES_ENABLED ? { startingSemester } : {}) }
  );

  revalidatePath("/dashboard", "layout");
  return { ok: true, data: { documentId, name, email, emailSent } };
}

