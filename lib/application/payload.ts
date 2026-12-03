import type { ApplicationFiles, ApplicationForm, ApplicationTextFields } from "@/lib/types/application.types";
import { SIWES_CATEGORY } from "./fields";
import { normalisePhone } from "./phone";

/** The exact keys and order the original onboarding form appended (Strapi field names). */
const TODAY_KEYS: (keyof ApplicationTextFields)[] = [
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
  "hasNetacadAccount",
  "netacadId",
  "preferredNetwork",
  "numberForData",
  "referralCode",
  "currentEducationLevel",
];

/**
 * Builds the FormData for submitEnrollmentAction.
 * With includeNewFields=false it is identical to what the original form sent
 * (phone numbers are normalised to the stored 10-digit format first).
 */
export function buildEnrollmentFormData(
  form: ApplicationForm,
  files: ApplicationFiles,
  includeNewFields: boolean
): FormData {
  const values: ApplicationTextFields = {
    ...form,
    phoneNumber: normalisePhone(form.phoneNumber) ?? form.phoneNumber,
    numberForData: normalisePhone(form.numberForData) ?? form.numberForData,
  };

  const data = new FormData();
  for (const key of TODAY_KEYS) data.append(`data[${key}]`, String(values[key]));
  if (files.passport) data.append("files.passport", files.passport);
  if (files.schoolIdCard) data.append("files.schoolIdCard", files.schoolIdCard);

  if (includeNewFields) {
    data.append("data[highestQualification]", form.highestQualification);
    data.append("data[classMode]", form.classMode);
    data.append("data[preferredTime]", form.preferredTime);
    data.append("data[preferredDays]", form.preferredDays.join(","));
    data.append("data[preferredStartDate]", form.preferredStartDate);
    data.append("data[dateOfBirth]", form.dateOfBirth);
    if (files.placementLetter && form.currentEducationLevel === SIWES_CATEGORY) {
      data.append("files.placementLetter", files.placementLetter);
    }
  }

  return data;
}
