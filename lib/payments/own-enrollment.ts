import "server-only";
/** The signed-in student's own enrollment (read with their token). Server-side only. */
export type OwnEnrollment = {
  documentId: string;
  isPaymentDone: boolean;
  batchName: string | null;
  currentEducationLevel: string | null;
};

export async function fetchOwnEnrollment(userId: number, token: string): Promise<OwnEnrollment | null> {
  const res = await fetch(`${process.env.STRAPI_URL}/api/enrollments?filters[user][id][$eq]=${userId}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Enrollment lookup failed: ${res.status}`);
  const json = await res.json();
  const e = json?.data?.[0];
  if (!e) return null;
  return {
    documentId: e.documentId,
    isPaymentDone: Boolean(e.isPaymentDone),
    batchName: e.batchName ?? null,
    currentEducationLevel: e.currentEducationLevel ?? null,
  };
}
