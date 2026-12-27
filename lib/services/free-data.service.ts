import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- keeps the call signatures the actions already use */
import type { DataDelivery, DataLine, DataLineChangeRequest, DataNetwork } from "@/lib/types/free-data.types";
import { normalisePhone } from "@/lib/application/phone";
import { isNotFound, strapi, strapiAll } from "./strapi";

/**
 * Free data (5GB monthly for 12 months) in Strapi. Only months staff have recorded are stored
 * (/api/data-deliveries); the rest show as scheduled. Line changes: /api/data-line-requests.
 * Students read only their own; staff record deliveries and decide line changes.
 */
const MONTHS = 12;
const BUNDLE = "5GB";

type DeliveryRow = {
  documentId: string;
  month: number;
  network: DataNetwork;
  number: string;
  bundle?: string | null;
  status: "delivered" | "failed";
  method?: DataDelivery["method"] | null;
  transactionId?: string | null;
  deliveredAt?: string | null;
  user?: { id: number } | null;
};
type RequestRow = {
  documentId: string;
  network: DataNetwork;
  number: string;
  status: DataLineChangeRequest["status"];
  createdAt: string;
  decidedAt?: string | null;
  user?: { id: number } | null;
};
type Line = { network: DataNetwork; number: string };

const request = (r: RequestRow): DataLineChangeRequest => ({
  id: r.documentId,
  network: r.network,
  number: r.number,
  status: r.status,
  createdAt: r.createdAt,
});

/** The line in use now: the latest approved change, or the one from the application. */
export function currentLine(original: Line, requests: { status: string; network: DataNetwork; number: string; decidedAt?: string | null; createdAt: string }[]): Line {
  const approved = requests
    .filter((r) => r.status === "approved")
    .sort((a, b) => +new Date(b.decidedAt ?? b.createdAt) - +new Date(a.decidedAt ?? a.createdAt))[0];
  return approved ? { network: approved.network, number: approved.number } : original;
}

function schedule(startIso: string, line: Line, recorded: DeliveryRow[]): DataDelivery[] {
  const start = new Date(startIso);
  return Array.from({ length: MONTHS }, (_, i) => {
    const month = i + 1;
    const due = new Date(start);
    due.setMonth(start.getMonth() + i);
    const r = recorded.find((d) => d.month === month);
    if (r) {
      return {
        id: r.documentId,
        month,
        network: r.network,
        number: r.number,
        bundle: r.bundle || BUNDLE,
        status: r.status,
        deliveredAt: r.deliveredAt ?? null,
        scheduledFor: due.toISOString(),
        method: r.method ?? undefined,
        transactionId: r.transactionId ?? undefined,
      };
    }
    return { id: `scheduled_${month}`, month, network: line.network, number: line.number, bundle: BUNDLE, status: "scheduled", deliveredAt: null, scheduledFor: due.toISOString() };
  });
}

const ownRequests = (token: string) => strapiAll<RequestRow>(token, "/data-line-requests", { sort: "createdAt:desc" });

/* ---- Student ---- */
export async function fetchDataDeliveries(
  token: string,
  _userId: number,
  line: { network: DataNetwork; number: string; startDate: string }
): Promise<DataDelivery[]> {
  const [recorded, requests] = await Promise.all([strapiAll<DeliveryRow>(token, "/data-deliveries"), ownRequests(token)]);
  return schedule(line.startDate, currentLine(line, requests), recorded);
}

export async function fetchDataLineRequests(token: string, _userId: number): Promise<DataLineChangeRequest[]> {
  return (await ownRequests(token)).map(request);
}

/** The student's current line (after any approved change). */
export async function fetchCurrentDataLine(token: string, original: Line): Promise<Line> {
  return currentLine(original, await ownRequests(token));
}

export async function createDataLineRequest(
  token: string,
  _userId: number,
  input: { network: DataNetwork; number: string }
): Promise<DataLineChangeRequest> {
  const json = await strapi<{ data: RequestRow }>(token, "/data-line-requests", { method: "POST", body: { data: input } });
  return request(json.data);
}

/* ---- Admin ---- */
export async function listDataLines(
  token: string,
  students: { userId: number; name: string; network: DataNetwork; number: string; startDate: string }[]
): Promise<DataLine[]> {
  const [recorded, requests] = await Promise.all([
    strapiAll<DeliveryRow>(token, "/data-deliveries"),
    strapiAll<RequestRow>(token, "/data-line-requests", { sort: "createdAt:desc" }),
  ]);
  return students.map((st) => {
    const mine = requests.filter((r) => r.user?.id === st.userId);
    const line = currentLine(st, mine);
    return {
      userId: st.userId,
      name: st.name,
      network: line.network,
      number: line.number,
      deliveries: schedule(st.startDate, line, recorded.filter((d) => d.user?.id === st.userId)),
      pendingRequest: mine.map(request).find((r) => r.status === "pending") ?? null,
    };
  });
}

/** Records month `month` for a student, on the line they're using now. Saving again updates it. */
export async function recordDelivery(
  token: string,
  userId: number,
  month: number,
  update: { status: "delivered" | "failed"; method?: DataDelivery["method"]; transactionId?: string }
): Promise<DataDelivery | null> {
  const enrollment = (
    await strapi<{ data: { preferredNetwork?: string; numberForData?: string; createdAt: string }[] }>(token, "/enrollments", {
      query: { "filters[user][id][$eq]": userId, "pagination[pageSize]": 1 },
    })
  ).data?.[0];
  if (!enrollment) return null;
  const requests = await strapiAll<RequestRow>(token, "/data-line-requests", { "filters[user][id][$eq]": userId });
  const original = {
    network: (["Mtn", "Glo", "Airtel", "mobile9"].includes(enrollment.preferredNetwork ?? "") ? enrollment.preferredNetwork : "Mtn") as DataNetwork,
    number: normalisePhone(enrollment.numberForData ?? "") ?? enrollment.numberForData ?? "",
  };
  const line = currentLine(original, requests);
  try {
    const json = await strapi<{ data: DeliveryRow }>(token, "/data-deliveries", {
      method: "POST",
      body: { data: { user: userId, month, ...line, bundle: BUNDLE, ...update } },
    });
    return schedule(enrollment.createdAt, line, [json.data])[month - 1];
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function setLineRequestStatus(
  token: string,
  _userId: number,
  requestId: string,
  status: "approved" | "declined"
): Promise<DataLineChangeRequest | null> {
  try {
    const json = await strapi<{ data: RequestRow }>(token, `/data-line-requests/${encodeURIComponent(requestId)}`, {
      method: "PUT",
      body: { data: { status } },
    });
    return request(json.data);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function listAllLineRequests(token: string): Promise<(DataLineChangeRequest & { userId: number })[]> {
  const rows = await strapiAll<RequestRow>(token, "/data-line-requests", { sort: "createdAt:desc" });
  return rows.map((r) => ({ ...request(r), userId: r.user?.id ?? 0 }));
}
