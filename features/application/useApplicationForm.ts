"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitEnrollmentAction } from "@/actions/enrollment/create-enrollment.actions";
import { useToast } from "@/components/toast/ToastContext";
import { compressImageForUpload } from "@/lib/application/compress-image";
import { clearDraft, loadDraft, saveDraft } from "@/lib/application/draft";
import { CATEGORY_FROM_PLAN, EMPTY_FORM } from "@/lib/application/fields";
import { buildEnrollmentFormData } from "@/lib/application/payload";
import {
  fileError,
  validateApplication,
  type ApplicationErrorKey,
  type ApplicationErrors,
} from "@/lib/application/validation";
import { NEW_FEATURES_ENABLED } from "@/lib/config/features";
import { withPlanIntent, type PlanIntent } from "@/lib/plan-intent";
import type { ApplicationFileKind, ApplicationFiles, ApplicationForm } from "@/lib/types/application.types";

export type StepNumber = 1 | 2 | 3 | 4;

/** Which fields belong to which step (for per-step validation and "Edit" links). */
export const STEP_FIELDS: Record<1 | 2 | 3, ApplicationErrorKey[]> = {
  1: [
    "currentEducationLevel",
    "classMode",
    "preferredTime",
    "preferredDays",
    "preferredStartDate",
    "firstName",
    "lastName",
    "dateOfBirth",
    "phoneNumber",
    "address",
    "country",
    "state",
  ],
  2: ["highestQualification", "yearOfStudy", "preferredNetwork", "numberForData"],
  3: ["passport", "schoolIdCard", "placementLetter"],
};

type Options = {
  /** Stable per-user key for the localStorage draft (the user id). */
  userKey: string;
  /** Plan picked on the landing page; passed on to /payment after submitting. */
  planIntent: PlanIntent;
};

/**
 * All application-form logic, moved out of the original 885-line onboarding component:
 * field state, the original validation rules, the NetAcad toggle, the referral-code
 * confirmation, the 1MB upload limit, submission to submitEnrollmentAction with the same
 * Strapi field names, and the redirect to /payment with the plan params.
 * Additions: steps, phone normalisation, readable file errors, and a localStorage draft.
 */
export function useApplicationForm({ userKey, planIntent }: Options) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState<ApplicationForm>(() => ({
    ...EMPTY_FORM,
    currentEducationLevel: (planIntent.category && CATEGORY_FROM_PLAN[planIntent.category]) || "",
  }));
  const [files, setFiles] = useState<ApplicationFiles>({ passport: null, schoolIdCard: null, placementLetter: null });
  const [fileErrors, setFileErrors] = useState<Partial<Record<ApplicationFileKind, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<ApplicationErrorKey, boolean>>>({});
  const [step, setStep] = useState<StepNumber>(1);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  /** Bumped when a step is blocked by errors, so the page can bring the first one into view. */
  const [focusErrorTick, setFocusErrorTick] = useState(0);
  const [confirmMissing, setConfirmMissing] = useState(false);
  /** Files being compressed in the browser; a newer pick for the same slot wins. */
  const [processing, setProcessing] = useState<Partial<Record<ApplicationFileKind, boolean>>>({});
  const pickToken = useRef<Partial<Record<ApplicationFileKind, number>>>({});
  const draftLoaded = useRef(false);

  /* ---------------- Draft (text fields only) ---------------- */
  useEffect(() => {
    const draft = loadDraft(userKey);
    if (draft) {
      /* eslint-disable react-hooks/set-state-in-effect -- restoring browser-only storage after hydration */
      setForm((f) => ({
        ...draft.form,
        currentEducationLevel: draft.form.currentEducationLevel || f.currentEducationLevel,
      }));
      // Files aren't saved, so never resume past the documents step
      const resume = Math.min(draft.step, 3) as StepNumber;
      setStep(resume);
      setCompleted(new Set(Array.from({ length: resume - 1 }, (_, i) => i + 1)));
      setSavedAt(draft.savedAt);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
    draftLoaded.current = true;
  }, [userKey]);

  useEffect(() => {
    if (!draftLoaded.current) return;
    const t = setTimeout(() => {
      const at = saveDraft(userKey, form, step);
      if (at) setSavedAt(at);
    }, 400);
    return () => clearTimeout(t);
  }, [form, step, userKey]);

  /* ---------------- Fields ---------------- */
  const errors: ApplicationErrors = useMemo(() => validateApplication(form, files), [form, files]);

  const setField = useCallback(<K extends keyof ApplicationForm>(key: K, value: ApplicationForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setFormError(null);
  }, []);

  const touch = useCallback((key: ApplicationErrorKey) => setTouched((t) => ({ ...t, [key]: true })), []);

  /** Error to show for a field: only after it was touched (or its step was submitted). */
  const errorFor = (key: ApplicationErrorKey): string | undefined =>
    (key in fileErrors ? fileErrors[key as ApplicationFileKind] : undefined) ??
    (touched[key] ? errors[key] : undefined);

  /** NetAcad: same as before — switching clears the ID. */
  const setHasNetacad = (has: boolean) => setForm((f) => ({ ...f, hasNetacadAccount: has, netacadId: "" }));

  const toggleDay = (day: ApplicationForm["preferredDays"][number]) =>
    setForm((f) => ({
      ...f,
      preferredDays: f.preferredDays.includes(day) ? f.preferredDays.filter((d) => d !== day) : [...f.preferredDays, day],
    }));

  /* ---------------- Files (1MB limit, JPG/PNG) ---------------- */
  const applyFile = (kind: ApplicationFileKind, file: File | null) => {
    const err = fileError(kind, file);
    setFileErrors((e) => ({ ...e, [kind]: err }));
    setTouched((t) => ({ ...t, [kind]: true }));
    // A rejected file is not kept, so it can't be submitted
    setFiles((f) => ({ ...f, [kind]: err ? null : file }));
    setFormError(null);
  };

  /** Large phone photos are resized/re-encoded first; the size and type check runs on the result. */
  const setFile = async (kind: ApplicationFileKind, file: File | null) => {
    const token = (pickToken.current[kind] ?? 0) + 1;
    pickToken.current[kind] = token;
    if (!file) {
      setProcessing((p) => ({ ...p, [kind]: false }));
      applyFile(kind, null);
      return;
    }
    setProcessing((p) => ({ ...p, [kind]: true }));
    const prepared = await compressImageForUpload(file);
    if (pickToken.current[kind] !== token) return; // a newer file was picked meanwhile
    setProcessing((p) => ({ ...p, [kind]: false }));
    applyFile(kind, prepared);
  };

  /* ---------------- Steps ---------------- */
  const stepErrors = (s: 1 | 2 | 3) => STEP_FIELDS[s].filter((k) => errors[k]);

  const goTo = (target: StepNumber) => {
    // Can always go back; forward only to steps already reached
    if (target <= step || completed.has(target - 1)) setStep(target);
  };

  const next = () => {
    if (step === 4) return;
    const s = step as 1 | 2 | 3;
    setTouched((t) => ({ ...t, ...Object.fromEntries(STEP_FIELDS[s].map((k) => [k, true])) }));
    if (stepErrors(s).length) {
      setFocusErrorTick((t) => t + 1);
      return false;
    }
    setCompleted((c) => new Set(c).add(s));
    setStep((s + 1) as StepNumber);
    return true;
  };

  const back = () => setStep((s) => (s > 1 ? ((s - 1) as StepNumber) : s));

  /* ---------------- Submit ---------------- */
  const performSubmission = () => {
    if (!files.passport || !files.schoolIdCard) {
      setFormError("Please upload your passport photograph and school ID card.");
      setStep(3);
      return;
    }

    startTransition(async () => {
      const data = buildEnrollmentFormData(form, files, NEW_FEATURES_ENABLED);
      let res: { success: boolean; message?: string };
      try {
        res = await submitEnrollmentAction(data);
      } catch {
        res = { success: false, message: "We couldn't submit your application. Check your connection and try again." };
      }

      if (!res.success) {
        setFormError(res.message ?? "We couldn't submit your application. Please try again.");
        return;
      }

      clearDraft(userKey);
      showToast({
        type: "success",
        title: "Application submitted",
        description: "Your details have been saved. Choose a plan to complete enrolment.",
      });
      router.replace(withPlanIntent("/payment", planIntent));
    });
  };

  const submit = () => {
    setFormError(null);
    // Touch everything so every remaining problem is visible
    setTouched((t) => ({
      ...t,
      ...Object.fromEntries([...STEP_FIELDS[1], ...STEP_FIELDS[2], ...STEP_FIELDS[3]].map((k) => [k, true])),
    }));
    const firstBad = ([1, 2, 3] as const).find((s) => stepErrors(s).length);
    if (firstBad) {
      setFormError("Some details need fixing before you can submit. We've taken you to the first one.");
      setStep(firstBad);
      setFocusErrorTick((t) => t + 1);
      return;
    }
    if (!confirmed) {
      setFormError("Please confirm that the information you've provided is accurate.");
      setConfirmMissing(true);
      setFocusErrorTick((t) => t + 1);
      return;
    }
    // Same as before: ask before submitting without a referral code
    if (!form.referralCode.trim()) {
      setShowReferralModal(true);
      return;
    }
    performSubmission();
  };

  const confirmWithoutReferral = () => {
    setShowReferralModal(false);
    performSubmission();
  };

  return {
    form,
    files,
    errors,
    errorFor,
    setField,
    touch,
    setHasNetacad,
    toggleDay,
    setFile,
    processing,
    step,
    completed,
    goTo,
    next,
    back,
    submit,
    confirmed,
    setConfirmed: (v: boolean) => {
      setConfirmed(v);
      if (v) setConfirmMissing(false);
    },
    confirmMissing,
    focusErrorTick,
    showReferralModal,
    closeReferralModal: () => setShowReferralModal(false),
    confirmWithoutReferral,
    isPending,
    formError,
    savedAt,
  };
}

export type ApplicationFormApi = ReturnType<typeof useApplicationForm>;
