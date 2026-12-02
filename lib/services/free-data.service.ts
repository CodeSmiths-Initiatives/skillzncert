import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- mock services keep the real call signature (token) */
import type { DataDelivery, DataLineChangeRequest, DataNetwork } from "@/lib/types/free-data.types";
import { allEntries, mockId, userStore } from "./mock-store";
import type { DataDelivery as Delivery, DataLine } from "@/lib/types/free-data.types";

/**
 * MOCK — free data deliveries (5GB monthly for 12 months) and line change requests.
 * Future Strapi: GET /api/data-deliveries, POST/GET /api/data-line-requests. See BACKEND_TODO.md.
 */
type Store = { deliveries: DataDelivery[]; requests: DataLineChangeRequest[] };

function seed(network: DataNetwork, number: string, startIso: string): () => Store {
  return () => {
    const start = new Date(startIso);
    const now = Date.now();
    const deliveries: DataDelivery[] = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(start);
      d.setMonth(start.getMonth() + i);
      const past = d.getTime() <= now;
      return {
        id: `dd_${i + 1}`,
        month: i + 1,
        network,
        number,
        bundle: "5GB",
        status: past ? "delivered" : "scheduled",
        deliveredAt: past ? d.toISOString() : null,
        scheduledFor: d.toISOString(),
      };
    });
    return { deliveries, requests: [] };
  };
}

export async function fetchDataDeliveries(
  _token: string,
  userId: number,
  line: { network: DataNetwork; number: string; startDate: string }
): Promise<DataDelivery[]> {
  return [...userStore("free-data", userId, seed(line.network, line.number, line.startDate)).deliveries];
}

export async function fetchDataLineRequests(_token: string, userId: number): Promise<DataLineChangeRequest[]> {
  return [...(userStore<Store>("free-data", userId, () => ({ deliveries: [], requests: [] })).requests)];
}

export async function createDataLineRequest(
  _token: string,
  userId: number,
  input: { network: DataNetwork; number: string }
): Promise<DataLineChangeRequest> {
  const store = userStore<Store>("free-data", userId, () => ({ deliveries: [], requests: [] }));
  const req: DataLineChangeRequest = { id: mockId("dlr"), ...input, status: "pending", createdAt: new Date().toISOString() };
  store.requests.unshift(req);
  return req;
}

/* ---- Admin (Module 7): same store as the student side ---- */
export async function listDataLines(
  _token: string,
  students: { userId: number; name: string; network: DataNetwork; number: string; startDate: string }[]
): Promise<DataLine[]> {
  return students.map((st) => {
    const store = userStore("free-data", st.userId, seed(st.network, st.number, st.startDate));
    if (store.deliveries.length === 0) Object.assign(store, seed(st.network, st.number, st.startDate)(), { requests: store.requests });
    const latest = store.deliveries.find((d) => d.status === "scheduled") ?? store.deliveries[store.deliveries.length - 1];
    return {
      userId: st.userId,
      name: st.name,
      network: latest?.network ?? st.network,
      number: latest?.number ?? st.number,
      deliveries: [...store.deliveries],
      pendingRequest: store.requests.find((r) => r.status === "pending") ?? null,
    };
  });
}

export async function recordDelivery(
  _token: string,
  userId: number,
  month: number,
  update: { status: "delivered" | "failed"; method?: Delivery["method"]; transactionId?: string }
): Promise<Delivery | null> {
  const store = userStore<Store>("free-data", userId, () => ({ deliveries: [], requests: [] }));
  const d = store.deliveries.find((x) => x.month === month);
  if (!d) return null;
  Object.assign(d, update, { deliveredAt: update.status === "delivered" ? new Date().toISOString() : null });
  return { ...d };
}

export async function setLineRequestStatus(
  _token: string,
  userId: number,
  requestId: string,
  status: "approved" | "declined"
): Promise<DataLineChangeRequest | null> {
  const store = userStore<Store>("free-data", userId, () => ({ deliveries: [], requests: [] }));
  const r = store.requests.find((x) => x.id === requestId);
  if (!r) return null;
  r.status = status;
  if (status === "approved") {
    // The new line is used from the next scheduled delivery
    for (const d of store.deliveries) if (d.status === "scheduled") Object.assign(d, { network: r.network, number: r.number });
  }
  return { ...r };
}

export async function listAllLineRequests(_token: string): Promise<(DataLineChangeRequest & { userId: number })[]> {
  return allEntries<Store>("free-data").flatMap(([userId, s]) => s.requests.map((r) => ({ ...r, userId })));
}
