/**
 * Application (enrollment) form types.
 * `ApplicationTextFields` are the fields sent to Strapi today — names must match the
 * Strapi enrollment content type exactly. `NewApplicationFields` are only sent when
 * NEXT_PUBLIC_ENABLE_NEW_FEATURES is true (see BACKEND_TODO.md).
 */
export type ApplicationTextFields = {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  address: string;
  state: string;
  country: string;
  preferredLanguage: string;
  yearOfStudy: string;
  previousCertification: string;
  universityAttending: string;
  hasNetacadAccount: boolean;
  netacadId: string;
  preferredNetwork: string;
  numberForData: string;
  referralCode: string;
  currentEducationLevel: string;
};

export type ClassMode = "Online" | "Physical" | "Hybrid";
export type PreferredTime = "Morning Batch" | "Noon Batch" | "Evening Batch";
export type WeekDay = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat";

export type NewApplicationFields = {
  highestQualification: string;
  classMode: ClassMode | "";
  preferredTime: PreferredTime | "";
  preferredDays: WeekDay[];
  /** yyyy-mm-dd */
  preferredStartDate: string;
  /** yyyy-mm-dd */
  dateOfBirth: string;
};

export type ApplicationForm = ApplicationTextFields & NewApplicationFields;

export type ApplicationFileKind = "passport" | "schoolIdCard" | "placementLetter";
export type ApplicationFiles = Record<ApplicationFileKind, File | null>;
