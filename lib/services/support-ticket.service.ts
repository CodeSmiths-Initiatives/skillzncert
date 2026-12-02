import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- mock services keep the real call signature (token) */
import type { SupportTicket, TicketCategory } from "@/lib/types/support.types";
import { allEntries, daysAgo, mockId, userStore } from "./mock-store";
import type { TicketStatus } from "@/lib/types/support.types";

/**
 * MOCK — support tickets. Future Strapi: /api/support-tickets (+ messages), student sees
 * only their own; admins see all (Module 7 inbox). See BACKEND_TODO.md.
 */
function seed(): SupportTicket[] {
  return [
    {
      id: "tkt_seed",
      subject: "Free data",
      category: "data",
      status: "resolved",
      createdAt: daysAgo(6),
      updatedAt: daysAgo(5),
      messages: [
        { id: "m1", from: "student", body: "My first data bundle arrived. Thank you!", at: daysAgo(6) },
        { id: "m2", from: "support", body: "Glad to hear it! Enjoy your classes.", at: daysAgo(5) },
      ],
    },
  ];
}

export async function fetchTickets(_token: string, userId: number): Promise<SupportTicket[]> {
  return [...userStore("tickets", userId, seed)].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
}

export async function createTicket(
  _token: string,
  userId: number,
  input: { subject: string; category: TicketCategory; message: string },
  student?: { name: string; email: string }
): Promise<SupportTicket> {
  const now = new Date().toISOString();
  const ticket: SupportTicket = {
    id: mockId("tkt"),
    subject: input.subject,
    category: input.category,
    status: "open",
    createdAt: now,
    updatedAt: now,
    messages: [{ id: mockId("m"), from: "student", body: input.message, at: now }],
    studentName: student?.name,
    studentEmail: student?.email,
  };
  userStore("tickets", userId, seed).unshift(ticket);
  return ticket;
}

export async function replyToTicket(_token: string, userId: number, ticketId: string, message: string): Promise<SupportTicket | null> {
  const t = userStore("tickets", userId, seed).find((x) => x.id === ticketId);
  if (!t) return null;
  const now = new Date().toISOString();
  t.messages.push({ id: mockId("m"), from: "student", body: message, at: now });
  t.status = "open";
  t.updatedAt = now;
  return t;
}

/* ---- Admin (Module 7 support inbox): same store as the student side ---- */
export type InboxTicket = SupportTicket & { userId: number };

export async function listAllTickets(_token: string): Promise<InboxTicket[]> {
  return allEntries<SupportTicket[]>("tickets")
    .flatMap(([userId, tickets]) => tickets.map((t) => ({ ...t, userId })))
    .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
}

export async function adminReplyToTicket(_token: string, userId: number, ticketId: string, message: string): Promise<SupportTicket | null> {
  const t = userStore("tickets", userId, seed).find((x) => x.id === ticketId);
  if (!t) return null;
  const now = new Date().toISOString();
  t.messages.push({ id: mockId("m"), from: "support", body: message, at: now });
  t.status = "answered";
  t.updatedAt = now;
  return t;
}

export async function setTicketStatus(_token: string, userId: number, ticketId: string, status: TicketStatus): Promise<SupportTicket | null> {
  const t = userStore("tickets", userId, seed).find((x) => x.id === ticketId);
  if (!t) return null;
  t.status = status;
  t.updatedAt = new Date().toISOString();
  return t;
}
