import "server-only";
import type { Announcement } from "@/lib/types/announcement.types";
import { daysAgo, userStore } from "./mock-store";

/**
 * MOCK — announcements. Signatures match the future Strapi calls
 * (GET /api/announcements, POST /api/announcement-reads). See BACKEND_TODO.md.
 */
function seed(): Announcement[] {
  return [
    {
      id: "ann_welcome",
      title: "Welcome to the new student portal",
      body: "Your classes, payments and profile are now all in one place. Tell us what you think through Support.",
      category: "general",
      important: false,
      publishedAt: daysAgo(1),
      read: false,
    },
    {
      id: "ann_lab",
      title: "Packet Tracer lab this Saturday",
      body: "Bring your laptop with Cisco Packet Tracer installed. We'll build a small office network together.",
      category: "class",
      important: true,
      publishedAt: daysAgo(3),
      read: false,
    },
    {
      id: "ann_due",
      title: "Instalment reminders",
      body: "If you're on an instalment plan, you'll see your next due date on the Payments page. Pay before the due date to keep your place.",
      category: "payment",
      important: false,
      publishedAt: daysAgo(9),
      read: true,
    },
  ];
}

export async function fetchAnnouncements(_token: string, userId: number): Promise<Announcement[]> {
  return [...userStore("announcements", userId, seed)].sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt));
}

export async function markAnnouncementRead(_token: string, userId: number, id: string): Promise<void> {
  const list = userStore("announcements", userId, seed);
  const a = list.find((x) => x.id === id);
  if (a) a.read = true;
}
