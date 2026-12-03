import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- mock services keep the real call signature (token) */
import type { Announcement, AnnouncementAudience, AnnouncementInput } from "@/lib/types/announcement.types";
import { daysAgo, mockId, sharedStore, userStore } from "./mock-store";

/**
 * MOCK — announcements: one shared list (admins post) + a read state per student.
 * Signatures match the future Strapi calls (GET/POST/PUT/DELETE /api/announcements,
 * POST /api/announcement-reads). See BACKEND_TODO.md.
 */
type Stored = Omit<Announcement, "read" | "important">;

function seed(): Stored[] {
  return [
    {
      id: "ann_welcome",
      title: "Welcome to the new student portal",
      body: "Your classes, payments and profile are now all in one place. Tell us what you think through Support.",
      category: "general",
      priority: "normal",
      pinned: true,
      audience: "all",
      publishedAt: daysAgo(1),
    },
    {
      id: "ann_lab",
      title: "Packet Tracer lab this Saturday",
      body: "Bring your laptop with Cisco Packet Tracer installed. We'll build a small office network together.",
      category: "class",
      priority: "important",
      pinned: false,
      audience: "all",
      publishedAt: daysAgo(3),
    },
    {
      id: "ann_due",
      title: "Instalment reminders",
      body: "If you're on an instalment plan, you'll see your next due date on the Payments page. Pay before the due date to keep your place.",
      category: "payment",
      priority: "normal",
      pinned: false,
      audience: "all",
      publishedAt: daysAgo(9),
    },
  ];
}

const list = () => sharedStore<Stored[]>("announcements", seed);
const reads = (userId: number) => userStore<Set<string>>("announcement-reads", userId, () => new Set(["ann_due"]));

const order = (a: Stored, b: Stored) => Number(b.pinned) - Number(a.pinned) || +new Date(b.publishedAt) - +new Date(a.publishedAt);
const view = (a: Stored, read: boolean): Announcement => ({ ...a, important: a.priority !== "normal", read });

/** Student: announcements for their audience (category), newest first, pinned on top. */
export async function fetchAnnouncements(
  _token: string,
  userId: number,
  audience?: Exclude<AnnouncementAudience, "all">
): Promise<Announcement[]> {
  const r = reads(userId);
  return list()
    .filter((a) => a.audience === "all" || a.audience === audience)
    .sort(order)
    .map((a) => view(a, r.has(a.id)));
}

export async function markAnnouncementRead(_token: string, userId: number, id: string): Promise<void> {
  reads(userId).add(id);
}

/* ---- Admin ---- */
export async function fetchAllAnnouncements(_token: string): Promise<Announcement[]> {
  return [...list()].sort(order).map((a) => view(a, false));
}

export async function createAnnouncement(_token: string, input: AnnouncementInput): Promise<Announcement> {
  const a: Stored = { id: mockId("ann"), ...input, publishedAt: new Date().toISOString() };
  list().unshift(a);
  return view(a, false);
}

export async function setAnnouncementPinned(_token: string, id: string, pinned: boolean): Promise<Announcement | null> {
  const a = list().find((x) => x.id === id);
  if (!a) return null;
  a.pinned = pinned;
  return view(a, false);
}

export async function deleteAnnouncement(_token: string, id: string): Promise<boolean> {
  const l = list();
  const i = l.findIndex((x) => x.id === id);
  if (i < 0) return false;
  l.splice(i, 1);
  return true;
}
