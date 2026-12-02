"use client";

import { useState, useTransition } from "react";
import { updateEnrollmentAction } from "@/actions/enrollment/update-enrollment.actions";
import { useToast } from "@/components/toast/ToastContext";
import { normalisePhone, PHONE_ERROR } from "@/lib/application/phone";
import { fileError } from "@/lib/application/validation";
import type { EnrollmentData } from "@/lib/services/enrollment.service";

/**
 * Profile editing, moved out of the old ProfileView: same editable fields, same
 * updateEnrollmentAction call (now owner-checked on the server). Validation uses the
 * application form's rules (Strapi-compatible names, phone normalised to 10 digits,
 * JPG/PNG under 1MB) and readable messages.
 */
export type ProfileForm = {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  address: string;
  state: string;
  country: string;
  preferredLanguage: string;
  currentEducationLevel: string;
  yearOfStudy: string;
  previousCertification: string;
  universityAttending: string;
  hasNetacadAccount: boolean;
  netacadId: string;
  preferredNetwork: string;
  numberForData: string;
  referralCode: string;
};

export function formFromEnrollment(e: EnrollmentData): ProfileForm {
  return {
    firstName: e.firstName ?? "",
    lastName: e.lastName ?? "",
    phoneNumber: e.phoneNumber ?? "",
    address: e.address ?? "",
    state: e.state ?? "",
    country: e.country ?? "",
    preferredLanguage: e.preferredLanguage ?? "",
    currentEducationLevel: e.currentEducationLevel ?? "",
    yearOfStudy: e.yearOfStudy == null ? "" : String(e.yearOfStudy),
    previousCertification: e.previousCertification ?? "",
    universityAttending: e.universityAttending ?? "",
    hasNetacadAccount: Boolean(e.hasNetacadAccount),
    netacadId: e.netacadId ?? "",
    preferredNetwork: e.preferredNetwork ?? "",
    numberForData: e.numberForData ?? "",
    referralCode: e.referralCode ?? "",
  };
}

function nameError(v: string, label: string): string | undefined {
  if (!v.trim()) return `Enter your ${label.toLowerCase()}.`;
  if (!/^[a-zA-Z]+$/.test(v)) return `${label} can only contain letters (A–Z), with no spaces.`;
  if (v.length < 2 || v.length > 20) return `${label} must be 2–20 letters long.`;
}

export function useProfile(enrollment: EnrollmentData, onSaved: () => void) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<ProfileForm>(() => formFromEnrollment(enrollment));
  const [passport, setPassport] = useState<File | null>(null);
  const [schoolId, setSchoolId] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const errors: Partial<Record<keyof ProfileForm | "passport" | "schoolIdCard", string>> = {
    firstName: nameError(form.firstName, "First name"),
    lastName: nameError(form.lastName, "Last name"),
    phoneNumber: normalisePhone(form.phoneNumber) ? undefined : PHONE_ERROR,
    numberForData: normalisePhone(form.numberForData) ? undefined : PHONE_ERROR,
    passport: fileError("passport", passport),
    schoolIdCard: fileError("schoolIdCard", schoolId),
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const set = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setFormError(null);
  };

  const cancel = () => {
    setForm(formFromEnrollment(enrollment));
    setPassport(null);
    setSchoolId(null);
    setFormError(null);
    setEditing(false);
  };

  const save = () => {
    if (hasErrors) {
      setFormError("Some details need fixing before you can save.");
      return;
    }
    startTransition(async () => {
      const data = new FormData();
      const values: ProfileForm = {
        ...form,
        phoneNumber: normalisePhone(form.phoneNumber) ?? form.phoneNumber,
        numberForData: normalisePhone(form.numberForData) ?? form.numberForData,
      };
      Object.entries(values).forEach(([key, value]) => data.append(`data[${key}]`, String(value)));
      if (passport) data.append("files.passport", passport);
      if (schoolId) data.append("files.schoolIdCard", schoolId);

      let result: { success: boolean; message?: string };
      try {
        result = await updateEnrollmentAction(enrollment.documentId, data);
      } catch {
        result = { success: false };
      }
      if (!result.success) {
        setFormError(
          result.message === "You can only update your own profile."
            ? result.message
            : "We couldn't save your changes. Check your details and try again."
        );
        return;
      }
      showToast({ type: "success", title: "Profile updated", description: "Your changes have been saved." });
      setEditing(false);
      setPassport(null);
      setSchoolId(null);
      onSaved();
    });
  };

  return { form, set, errors, editing, setEditing, cancel, save, isPending, formError, passport, setPassport, schoolId, setSchoolId };
}
