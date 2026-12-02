/**
 * Readable messages for application submission failures. Strapi/raw messages
 * (e.g. "3 errors occurred", "firstName must match the following…") never reach the UI.
 */
const FIELD_LABELS: Record<string, string> = {
  firstName: "first name",
  lastName: "last name",
  phoneNumber: "WhatsApp number",
  address: "address",
  state: "state",
  country: "country",
  preferredLanguage: "preferred language",
  currentEducationLevel: "category",
  yearOfStudy: "year of study",
  previousCertification: "previous certification",
  universityAttending: "institution",
  netacadId: "NetAcad email or ID",
  preferredNetwork: "data network",
  numberForData: "number for free data",
  referralCode: "referral code",
  passport: "passport photograph",
  schoolIdCard: "school ID card",
};

type Result = { success: boolean; message?: string; details?: unknown };

export function friendlyEnrollmentError(result: Result): string {
  const raw = result.message ?? "";

  if (/unauthori[sz]ed|forbidden|401|403/i.test(raw)) {
    return "Your session has expired. Please log in again, then resubmit your application.";
  }
  if (/failed to upload passport/i.test(raw)) {
    return "We couldn't upload your passport photograph. Check it's a JPG or PNG under 1MB and try again.";
  }
  if (/failed to upload school id/i.test(raw)) {
    return "We couldn't upload your school ID card. Check it's a JPG or PNG under 1MB and try again.";
  }
  if (/failed to upload placement letter/i.test(raw)) {
    return "We couldn't upload your placement letter. Check it's a PDF, JPG or PNG under 2MB and try again.";
  }
  if (/missing required files/i.test(raw)) {
    return "Please upload your passport photograph and school ID card.";
  }
  if (/body exceeded|too large|payload/i.test(raw)) {
    return "Your files are too large to send together. Please use smaller images (under 1MB each).";
  }
  if (/fetch failed|econnrefused|enotfound|network|timeout/i.test(raw)) {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  if (/unique|already exists|already taken/i.test(raw)) {
    return "An application already exists for this account. Go to your dashboard to continue.";
  }

  // Strapi ValidationError: details.errors[].path → name the fields
  const errors = (result.details as { errors?: { path?: (string | number)[] }[] } | undefined)?.errors;
  if (Array.isArray(errors) && errors.length) {
    const fields = [
      ...new Set(errors.map((e) => FIELD_LABELS[String(e.path?.[0] ?? "")]).filter(Boolean)),
    ];
    if (fields.length) {
      const list = fields.length === 1 ? fields[0] : `${fields.slice(0, -1).join(", ")} and ${fields.at(-1)}`;
      return `Please check your ${list} and try again.`;
    }
  }

  return "We couldn't submit your application. Please try again, or ask us on WhatsApp if it keeps happening.";
}
