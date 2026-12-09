"use client";

import { useCallback, useMemo, useRef, useState, useTransition } from "react";
import { emailError, validateEnrollee, type EnrolleeMode } from "@/lib/application/admin-enrollee";
import { compressImageForUpload } from "@/lib/application/compress-image";
import { EMPTY_FORM } from "@/lib/application/fields";
import { buildEnrollmentFormData } from "@/lib/application/payload";
import { fileError, type ApplicationErrorKey } from "@/lib/application/validation";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import type { ApplicationFileKind, ApplicationFiles, ApplicationForm } from "@/lib/types/application.types";

/**
 * Admin add / edit form state: the application form's fields and rules (same steps, same
 * validation, same photo compression), in one scrolling form instead of a wizard.
 */
export function useEnrolleeForm({ mode, initial, initialEmail = "" }: { mode: EnrolleeMode; initial?: ApplicationForm | null; initialEmail?: string }) {
  const [form, setForm] = useState<ApplicationForm>(() => initial ?? { ...EMPTY_FORM, country: "Nigeria" });
  const [files, setFiles] = useState<ApplicationFiles>({ passport: null, schoolIdCard: null, placementLetter: null });
  const [fileErrors, setFileErrors] = useState<Partial<Record<ApplicationFileKind, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<ApplicationErrorKey | "email", boolean>>>({});
  const [processing, setProcessing] = useState<Partial<Record<ApplicationFileKind, boolean>>>({});
  const [email, setEmailValue] = useState(initialEmail);
  const [formError, setFormError] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [isPending, start] = useTransition();
  const pickToken = useRef<Partial<Record<ApplicationFileKind, number>>>({});

  const errors = useMemo(() => validateEnrollee(form, files, mode, initial), [form, files, mode, initial]);
  const emailErr = mode === "add" ? emailError(email) : undefined;

  const setField = useCallback(<K extends keyof ApplicationForm>(key: K, value: ApplicationForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setFormError(null);
  }, []);
  const touch = useCallback((key: ApplicationErrorKey) => setTouched((t) => ({ ...t, [key]: true })), []);
  const errorFor = (key: ApplicationErrorKey): string | undefined =>
    (key in fileErrors ? fileErrors[key as ApplicationFileKind] : undefined) ?? (touched[key] ? errors[key] : undefined);
  const setHasNetacad = (has: boolean) => setForm((f) => ({ ...f, hasNetacadAccount: has, netacadId: "" }));
  const toggleDay = (day: ApplicationForm["preferredDays"][number]) =>
    setForm((f) => ({ ...f, preferredDays: f.preferredDays.includes(day) ? f.preferredDays.filter((d) => d !== day) : [...f.preferredDays, day] }));

  const setFile = async (kind: ApplicationFileKind, file: File | null) => {
    const token = (pickToken.current[kind] ?? 0) + 1;
    pickToken.current[kind] = token;
    const apply = (f: File | null) => {
      const err = fileError(kind, f);
      setFileErrors((e) => ({ ...e, [kind]: err }));
      setTouched((t) => ({ ...t, [kind]: true }));
      setFiles((x) => ({ ...x, [kind]: err ? null : f }));
      setFormError(null);
    };
    if (!file) {
      setProcessing((p) => ({ ...p, [kind]: false }));
      return apply(null);
    }
    setProcessing((p) => ({ ...p, [kind]: true }));
    const prepared = await compressImageForUpload(file);
    if (pickToken.current[kind] !== token) return;
    setProcessing((p) => ({ ...p, [kind]: false }));
    apply(prepared);
  };

  /** Validates everything, then calls `send` with the same FormData the application form sends. */
  const submit = (send: (fd: FormData) => Promise<string | null>) => {
    setFormError(null);
    setTouched((t) => ({ ...t, email: true, ...Object.fromEntries(Object.keys(EMPTY_FORM).concat("passport", "schoolIdCard", "placementLetter").map((k) => [k, true])) }));
    if (Object.keys(errors).length || emailErr || Object.values(processing).some(Boolean)) {
      setFormError(Object.values(processing).some(Boolean) ? "A photo is still being prepared. Try again in a moment." : "Some details need fixing. We've taken you to the first one.");
      setFocusTick((n) => n + 1);
      return;
    }
    start(async () => {
      const fd = buildEnrollmentFormData(form, files, NEW_FEATURES_ENABLED);
      if (mode === "add") fd.append("email", email.trim().toLowerCase());
      let message: string | null;
      try {
        message = await send(fd);
      } catch {
        message = "We couldn't reach the server. Check your connection and try again.";
      }
      if (message) setFormError(message);
    });
  };

  return {
    api: { form, setField, touch, errorFor, toggleDay, setHasNetacad, files, setFile, processing },
    email,
    setEmail: (v: string) => {
      setEmailValue(v);
      setFormError(null);
    },
    touchEmail: () => setTouched((t) => ({ ...t, email: true })),
    emailError: touched.email ? emailErr : undefined,
    submit,
    isPending,
    formError,
    focusTick,
  };
}
