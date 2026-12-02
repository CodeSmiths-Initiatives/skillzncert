export type TicketCategory = "payment" | "class" | "account" | "data" | "other";
export type TicketStatus = "open" | "answered" | "resolved";

export type TicketMessage = {
  id: string;
  from: "student" | "support";
  body: string;
  at: string;
};

export type SupportTicket = {
  id: string;
  subject: string;
  category: TicketCategory;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
  /** Shown to admins (from the student's account when the ticket was opened). */
  studentName?: string;
  studentEmail?: string;
};
