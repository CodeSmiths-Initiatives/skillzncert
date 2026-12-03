import type { ApplicationForm } from "@/lib/types/application.types";
import { EMPTY_FORM } from "./fields";

/**
 * Text-field draft of the application in localStorage, per user, so a refresh doesn't
 * lose progress. Files are never stored. All access is wrapped: storage can be full,
 * disabled or unavailable (private mode), and the form must keep working regardless.
 */
const PREFIX = "snc:application-draft:";
const KEY = (userKey: string) => `${PREFIX}v1:${userKey}`;

type Draft = { form: ApplicationForm; step: number; savedAt: number };

export function loadDraft(userKey: string): Draft | null {
  try {
    const raw = localStorage.getItem(KEY(userKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Draft>;
    if (!parsed || typeof parsed !== "object" || !parsed.form) return null;
    // Only keep known fields with the right types
    const form = { ...EMPTY_FORM };
    for (const k of Object.keys(EMPTY_FORM) as (keyof ApplicationForm)[]) {
      const v = (parsed.form as Record<string, unknown>)[k];
      if (typeof v === typeof EMPTY_FORM[k] && (Array.isArray(v) === Array.isArray(EMPTY_FORM[k]))) {
        (form as Record<string, unknown>)[k] = Array.isArray(v) ? v.filter((d) => typeof d === "string") : v;
      }
    }
    const step = typeof parsed.step === "number" ? Math.min(Math.max(1, parsed.step), 4) : 1;
    return { form, step, savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : Date.now() };
  } catch {
    return null;
  }
}

export function saveDraft(userKey: string, form: ApplicationForm, step: number): number | null {
  try {
    const savedAt = Date.now();
    localStorage.setItem(KEY(userKey), JSON.stringify({ form, step, savedAt } satisfies Draft));
    return savedAt;
  } catch {
    return null;
  }
}

/** Removes every application draft on this device (all users, all versions). Used on logout. */
export function clearAllDrafts(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage unavailable */
  }
}

export function clearDraft(userKey: string): void {
  try {
    localStorage.removeItem(KEY(userKey));
  } catch {
    /* ignore */
  }
}
