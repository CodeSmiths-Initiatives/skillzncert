import type { ApplicationForm, ClassMode, PreferredTime, WeekDay } from "@/lib/types/application.types";
import { GRADUATE_PLANS_ENABLED } from "@/lib/config/features";
import type { PlanCategory } from "@/lib/plan-intent";

/** Must match the Strapi enrollment `state` enumeration. */
export const NIGERIAN_STATES = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River",
  "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano",
  "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo",
  "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara",
] as const;

export const STATE_LABELS: Partial<Record<string, string>> = { FCT: "Federal Capital Territory" };

/** Strapi `country` enumeration. */
export const COUNTRIES = ["Nigeria"] as const;

export const SIWES_CATEGORY = "IT & SIWES";
/** Behind NEXT_PUBLIC_ENABLE_GRADUATE_PLANS (Strapi stores the category as a plain string). */
export const GRADUATE_CATEGORY = "Graduate";

const ALL_CATEGORIES = [
  { value: "Undergraduate", label: "Undergraduate" },
  { value: SIWES_CATEGORY, label: "IT & SIWES" },
  { value: "Post Secondary", label: "Post Secondary" },
  { value: GRADUATE_CATEGORY, label: "Graduate" },
] as const;

/** Values sent as `currentEducationLevel`: the categories offered right now. */
export const CATEGORIES = ALL_CATEGORIES.filter((c) => c.value !== GRADUATE_CATEGORY || GRADUATE_PLANS_ENABLED);

/** The options for a category select, keeping a saved value that's no longer offered (so it still shows). */
export function categoryOptions(current?: string): readonly { value: string; label: string }[] {
  return current && !CATEGORIES.some((c) => c.value === current)
    ? [...CATEGORIES, ALL_CATEGORIES.find((c) => c.value === current) ?? { value: current, label: current }]
    : CATEGORIES;
}

/** Landing-page plan category → application category (online has no single match). */
export const CATEGORY_FROM_PLAN: Partial<Record<PlanCategory, string>> = {
  siwes: "IT & SIWES",
  "post-secondary": "Post Secondary",
  graduate: GRADUATE_CATEGORY,
};

/** Strapi `preferredNetwork` enumeration values with display labels. */
export const NETWORKS = [
  { value: "Mtn", label: "MTN", badge: "MTN", bg: "#f5c400", fg: "#111" },
  { value: "Airtel", label: "Airtel", badge: "A", bg: "#e40000", fg: "#fff" },
  { value: "Glo", label: "Glo", badge: "G", bg: "#3aa335", fg: "#fff" },
  { value: "mobile9", label: "9mobile", badge: "9", bg: "#006b3f", fg: "#fff" },
] as const;

export const QUALIFICATIONS = [
  "SSCE / WAEC / NECO",
  "OND",
  "HND",
  "B.Sc / B.Eng / B.Tech",
  "M.Sc / MBA",
  "Ph.D",
  "Currently in university / polytechnic",
  "Other",
] as const;

export const LANGUAGES = ["English", "Yoruba", "Hausa", "Igbo", "French"] as const;

export const CLASS_MODES: { value: ClassMode; label: string; hint: string }[] = [
  { value: "Online", label: "Online", hint: "Live classes from anywhere, on your free data" },
  { value: "Physical", label: "Physical", hint: "In person at the Skillz'n'Cert training centre" },
  { value: "Hybrid", label: "Hybrid", hint: "Mix of online and in-person classes" },
];

export const PREFERRED_TIMES: { value: PreferredTime; label: string; hours: string }[] = [
  { value: "Morning Batch", label: "Morning", hours: "6:00 – 9:00 AM" },
  { value: "Noon Batch", label: "Noon", hours: "12:00 – 3:00 PM" },
  { value: "Evening Batch", label: "Evening", hours: "5:00 – 8:00 PM" },
];

export const WEEK_DAYS: WeekDay[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const FILE_RULES = {
  passport: { label: "Passport photograph", maxBytes: 1024 * 1024, types: ["image/png", "image/jpeg"], typeLabel: "JPG or PNG image" },
  schoolIdCard: { label: "School ID card", maxBytes: 1024 * 1024, types: ["image/png", "image/jpeg"], typeLabel: "JPG or PNG image" },
  placementLetter: {
    label: "SIWES / IT placement letter",
    maxBytes: 2 * 1024 * 1024,
    types: ["image/png", "image/jpeg", "application/pdf"],
    typeLabel: "PDF, JPG or PNG file",
  },
} as const;

export const EMPTY_FORM: ApplicationForm = {
  firstName: "",
  lastName: "",
  phoneNumber: "",
  address: "",
  state: "",
  country: "",
  preferredLanguage: "",
  yearOfStudy: "",
  previousCertification: "",
  universityAttending: "",
  hasNetacadAccount: false,
  netacadId: "",
  preferredNetwork: "",
  numberForData: "",
  referralCode: "",
  currentEducationLevel: "",
  highestQualification: "",
  classMode: "",
  preferredTime: "",
  preferredDays: [],
  preferredStartDate: "",
  dateOfBirth: "",
};
