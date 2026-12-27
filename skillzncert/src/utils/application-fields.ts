/**
 * Cleans the application fields added with the redesigned form, so empty values from the
 * form don't fail Strapi's own checks and wrong values get a readable message.
 * Returns a message to show, or null when the data is fine.
 */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const EMPTY_MEANS_UNSET = [
  "highestQualification",
  "classMode",
  "preferredTime",
  "preferredStartDate",
  "dateOfBirth",
  "placementLetter",
];

function validDate(value: unknown): boolean {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function cleanApplicationFields(data: Record<string, any>): string | null {
  for (const field of EMPTY_MEANS_UNSET) {
    if (data[field] === "") delete data[field];
  }

  if (typeof data.referralCode === "string") data.referralCode = data.referralCode.trim();

  if ("preferredDays" in data) {
    let days = data.preferredDays;
    if (typeof days === "string") days = days.split(",").map((d) => d.trim()).filter(Boolean);
    if (!Array.isArray(days) || days.some((d) => !DAYS.includes(d))) {
      return "Choose your preferred days from Monday to Saturday.";
    }
    days = [...new Set(days)];
    if (days.length === 1) return "Choose at least 2 preferred days.";
    data.preferredDays = days.length ? days : null;
  }

  if ("hybridDays" in data) {
    const days = data.hybridDays;
    if (days !== null && (!Array.isArray(days) || days.some((d) => !DAYS.includes(d)))) {
      return "Choose your in-person days from Monday to Saturday.";
    }
    data.hybridDays = days ? [...new Set(days)] : null;
    data.hybridDaysUpdatedAt = new Date().toISOString();
  } else {
    delete data.hybridDaysUpdatedAt;
  }

  for (const field of ["preferredStartDate", "dateOfBirth"]) {
    if (field in data && data[field] !== null && !validDate(data[field])) {
      return field === "dateOfBirth" ? "Enter a valid date of birth." : "Enter a valid start date.";
    }
  }

  if (data.dateOfBirth) {
    const born = new Date(`${data.dateOfBirth}T00:00:00Z`);
    const fourteen = new Date();
    fourteen.setUTCFullYear(fourteen.getUTCFullYear() - 14);
    if (born > fourteen) return "Applicants must be at least 14 years old.";
    if (born.getUTCFullYear() < 1900) return "Enter a valid date of birth.";
  }

  if (typeof data.highestQualification === "string" && data.highestQualification.length > 60) {
    return "Your qualification is too long. Please shorten it.";
  }

  return null;
}
