export type AnnouncementCategory = "general" | "class" | "payment" | "event";

export type Announcement = {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  important: boolean;
  publishedAt: string; // ISO
  read: boolean; // for the signed-in student
};
