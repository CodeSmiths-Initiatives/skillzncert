import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- keeps the call signatures the actions already use */
import type { SupportTicket, TicketCategory, TicketStatus } from "@/lib/types/support.types";
import { isNotFound, strapi, strapiAll } from "./strapi";

/**
 * Support tickets in Strapi (/api/support-tickets). Students see only their own; staff see all.
 * Who wrote a message and who owns a ticket come from the login on the Strapi side.
 */
type MessageRow = { documentId: string; from: "student" | "support"; body: string; createdAt: string };
type TicketRow = {
  documentId: string;
  subject: string;
  category: TicketCategory;
  status: TicketStatus;
  studentName?: string | null;
  studentEmail?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: { id: number } | null;
  messages?: MessageRow[];
};

const view = (t: TicketRow): SupportTicket => {
  const messages = [...(t.messages ?? [])]
    .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
    .map((m) => ({ id: m.documentId, from: m.from, body: m.body, at: m.createdAt }));
  return {
    id: t.documentId,
    subject: t.subject,
    category: t.category,
    status: t.status,
    createdAt: t.createdAt,
    updatedAt: messages.at(-1)?.at && messages.at(-1)!.at > t.updatedAt ? messages.at(-1)!.at : t.updatedAt,
    messages,
    studentName: t.studentName ?? undefined,
    studentEmail: t.studentEmail ?? undefined,
  };
};

const newestFirst = (a: SupportTicket, b: SupportTicket) => +new Date(b.updatedAt) - +new Date(a.updatedAt);

async function one(token: string, path: string, body: unknown, method = "POST"): Promise<SupportTicket | null> {
  try {
    const json = await strapi<{ data: TicketRow }>(token, path, { method, body: { data: body } });
    return view(json.data);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function fetchTickets(token: string, _userId: number): Promise<SupportTicket[]> {
  return (await strapiAll<TicketRow>(token, "/support-tickets")).map(view).sort(newestFirst);
}

/** The student's name and email are taken from their login by Strapi. */
export async function createTicket(
  token: string,
  _userId: number,
  input: { subject: string; category: TicketCategory; message: string },
  _student?: { name: string; email: string }
): Promise<SupportTicket> {
  const ticket = await one(token, "/support-tickets", input);
  if (!ticket) throw new Error("ticket not created");
  return ticket;
}

export async function replyToTicket(token: string, _userId: number, ticketId: string, message: string): Promise<SupportTicket | null> {
  return one(token, `/support-tickets/${encodeURIComponent(ticketId)}/reply`, { message });
}

/* ---- Admin (support inbox) ---- */
export type InboxTicket = SupportTicket & { userId: number };

export async function listAllTickets(token: string): Promise<InboxTicket[]> {
  const rows = await strapiAll<TicketRow>(token, "/support-tickets");
  return rows.map((t) => ({ ...view(t), userId: t.user?.id ?? 0 })).sort(newestFirst);
}

export async function adminReplyToTicket(token: string, _userId: number, ticketId: string, message: string): Promise<SupportTicket | null> {
  return one(token, `/support-tickets/${encodeURIComponent(ticketId)}/reply`, { message });
}

export async function setTicketStatus(token: string, _userId: number, ticketId: string, status: TicketStatus): Promise<SupportTicket | null> {
  return one(token, `/support-tickets/${encodeURIComponent(ticketId)}`, { status }, "PUT");
}
