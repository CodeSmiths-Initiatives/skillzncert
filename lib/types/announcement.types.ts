import type { PlanCategory } from "@/lib/plan-intent";

export type AnnouncementCategory = "general" | "class" | "payment" | "event";
export type AnnouncementPriority = "normal" | "important" | "urgent";
export type AnnouncementAudience = "all" | PlanCategory;

export type Announcement = {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  /** Derived: priority is important or urgent (kept for the student view). */
  important: boolean;
  pinned: boolean;
  audience: AnnouncementAudience;
  publishedAt: string; // ISO
  /** For the signed-in student; always false in admin lists. */
  read: boolean;
};

export type AnnouncementInput = {
  title: string;
  body: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  pinned: boolean;
  audience: AnnouncementAudience;
};
