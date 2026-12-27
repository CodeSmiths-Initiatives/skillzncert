import "server-only";
import type { Announcement, AnnouncementAudience, AnnouncementInput } from "@/lib/types/announcement.types";
import { isNotFound, strapi, strapiAll } from "./strapi";

/**
 * Announcements in Strapi: one shared list (staff post) + read marks per student
 * (/api/announcement-reads, limited to the signed-in student's own by Strapi).
 */
type Row = AnnouncementInput & { documentId: string; createdAt: string };
type ReadRow = { announcement?: { documentId: string } | null };

const SORT = { "sort[0]": "pinned:desc", "sort[1]": "createdAt:desc" };

const view = (a: Row, read: boolean): Announcement => ({
  id: a.documentId,
  title: a.title,
  body: a.body,
  category: a.category,
  priority: a.priority,
  pinned: Boolean(a.pinned),
  audience: a.audience,
  publishedAt: a.createdAt,
  important: a.priority !== "normal",
  read,
});

/** Student: announcements for their audience (category), pinned first, then newest. */
export async function fetchAnnouncements(
  token: string,
  _userId: number,
  audience?: Exclude<AnnouncementAudience, "all">
): Promise<Announcement[]> {
  const audienceFilter = audience
    ? { "filters[$or][0][audience][$eq]": "all", "filters[$or][1][audience][$eq]": audience }
    : { "filters[audience][$eq]": "all" };
  const [rows, reads] = await Promise.all([
    strapiAll<Row>(token, "/announcements", { ...SORT, ...audienceFilter }),
    strapiAll<ReadRow>(token, "/announcement-reads", { "populate[announcement][fields][0]": "documentId" }),
  ]);
  const read = new Set(reads.map((r) => r.announcement?.documentId).filter(Boolean));
  return rows.map((a) => view(a, read.has(a.documentId)));
}

export async function markAnnouncementRead(token: string, _userId: number, id: string): Promise<void> {
  await strapi(token, "/announcement-reads", { method: "POST", body: { data: { announcement: id } } });
}

/* ---- Admin ---- */
export async function fetchAllAnnouncements(token: string): Promise<Announcement[]> {
  return (await strapiAll<Row>(token, "/announcements", SORT)).map((a) => view(a, false));
}

export async function createAnnouncement(token: string, input: AnnouncementInput): Promise<Announcement> {
  const json = await strapi<{ data: Row }>(token, "/announcements", { method: "POST", body: { data: input } });
  return view(json.data, false);
}

export async function setAnnouncementPinned(token: string, id: string, pinned: boolean): Promise<Announcement | null> {
  try {
    const json = await strapi<{ data: Row }>(token, `/announcements/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: { data: { pinned } },
    });
    return view(json.data, false);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function deleteAnnouncement(token: string, id: string): Promise<boolean> {
  try {
    await strapi(token, `/announcements/${encodeURIComponent(id)}`, { method: "DELETE" });
    return true;
  } catch (error) {
    if (isNotFound(error)) return false;
    throw error;
  }
}
