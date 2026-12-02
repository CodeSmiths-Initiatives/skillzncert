import "server-only";
import type { DataDelivery, DataLineChangeRequest, DataNetwork } from "@/lib/types/free-data.types";
import { mockId, userStore } from "./mock-store";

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
