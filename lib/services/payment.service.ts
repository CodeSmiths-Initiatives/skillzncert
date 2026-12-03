export interface PaymentData {
  id: number;
  documentId: string;
  userDocumentId: string;
  enrollmentDocumentId: string;
  paymentMode: string;
  month: string;
  year: number;
  amount: number;
  emailAddress: string;
  paymentDate: string;
  reference?: string;
  planId?: string;
  planName?: string;
  planAmount?: number;
  planDiscount?: number;
  expiryDate?: string;
  nextPaymentDate?: string;
  createdAt: string;
  updatedAt: string;
  enrollment?: {
    id: number;
    documentId: string;
    firstName: string;
    lastName: string;
  };
}

export interface CreatePaymentInput {
  userDocumentId: string;
  enrollmentDocumentId: string;
  paymentMode: string;
  month: string;
  year: number;
  amount: number;
  emailAddress: string;
  paymentDate: string;
  reference?: string;
  planId?: string;
  planName?: string;
  planAmount?: number;
  planDiscount?: number;
  expiryDate?: string;
  nextPaymentDate?: string;
}

type StrapiEnrollmentRecord = {
  id?: number;
  documentId?: string;
  firstName?: string;
  lastName?: string;
};

type StrapiPaymentRecord = {
  id?: number;
  documentId?: string;
  userDocumentId?: string;
  enrollmentDocumentId?: string;
  paymentMode?: string;
  month?: string;
  year?: number;
  amount?: number | string;
  emailAddress?: string;
  paymentDate?: string;
  reference?: string;
  planId?: string;
  planName?: string;
  planAmount?: number | string;
  planDiscount?: number;
  expiryDate?: string;
  nextPaymentDate?: string;
  createdAt?: string;
  updatedAt?: string;
  enrollment?: StrapiEnrollmentRecord | null;
};

function mapPayment(payment: StrapiPaymentRecord): PaymentData {
  return {
    id: payment.id || 0,
    documentId: payment.documentId || "",
    userDocumentId: payment.userDocumentId || "",
    enrollmentDocumentId: payment.enrollmentDocumentId || "",
    paymentMode: payment.paymentMode || "",
    month: payment.month || "",
    year: payment.year || 0,
    amount: Number(payment.amount || 0),
    emailAddress: payment.emailAddress || "",
    paymentDate: payment.paymentDate || "",
    reference: payment.reference || "",
    planId: payment.planId || "",
    planName: payment.planName || "",
    planAmount: Number(payment.planAmount || 0),
    planDiscount: payment.planDiscount || 0,
    expiryDate: payment.expiryDate || "",
    nextPaymentDate: payment.nextPaymentDate || "",
    createdAt: payment.createdAt || "",
    updatedAt: payment.updatedAt || "",
    enrollment: payment.enrollment ? {
      id: payment.enrollment.id || 0,
      documentId: payment.enrollment.documentId || "",
      firstName: payment.enrollment.firstName || "",
      lastName: payment.enrollment.lastName || "",
    } : undefined,
  };
}

export async function createPayment(
  paymentData: CreatePaymentInput,
  token: string
): Promise<{ id: number; documentId: string }> {
  const res = await fetch(`${process.env.STRAPI_URL}/api/payments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ data: paymentData }),
    cache: "no-store",
  });

  if (!res.ok) {
    const errorText = await res.text();
    console.error("Strapi API Error:", res.status, errorText);
    throw new Error(`Failed to create payment: ${res.status}`);
  }

  const json = await res.json();
  
  return {
    id: json.data.id,
    documentId: json.data.documentId,
  };
}

/**
 * Finds a payment by its Paystack reference (used to make verification idempotent).
 * Throws if Strapi can't be reached, so callers never mistake an error for "not found".
 */
export async function fetchPaymentByReference(
  reference: string,
  token: string
): Promise<PaymentData | null> {
  const res = await fetch(
    `${process.env.STRAPI_URL}/api/payments?filters[reference][$eq]=${encodeURIComponent(reference)}&pagination[pageSize]=1`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );
  if (!res.ok) throw new Error(`Payment lookup failed: ${res.status}`);
  const json = await res.json();
  return (json?.data?.[0] as PaymentData | undefined) ?? null;
}

export type PaymentsPageQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  planId?: string;
  from?: string; // yyyy-mm-dd
  to?: string; // yyyy-mm-dd
};

export type PaymentsPage = {
  data: PaymentData[];
  pagination: { page: number; pageSize: number; pageCount: number; total: number };
};

/** Admin payment history, paged and filtered in Strapi (not in the browser). */
export async function fetchPaymentsPage(token: string, q: PaymentsPageQuery): Promise<PaymentsPage> {
  const params = new URLSearchParams();
  const page = Math.max(1, Math.floor(q.page ?? 1));
  const pageSize = Math.min(100, Math.max(5, Math.floor(q.pageSize ?? 20)));
  params.set("pagination[page]", String(page));
  params.set("pagination[pageSize]", String(pageSize));
  params.set("sort", "paymentDate:desc");
  params.set("populate[enrollment][fields][0]", "firstName");
  params.set("populate[enrollment][fields][1]", "lastName");
  if (q.planId) params.set("filters[planId][$eq]", q.planId);
  if (q.from) params.set("filters[paymentDate][$gte]", q.from);
  if (q.to) params.set("filters[paymentDate][$lte]", q.to);
  const search = q.search?.trim();
  if (search) {
    params.set("filters[$or][0][emailAddress][$containsi]", search);
    params.set("filters[$or][1][reference][$containsi]", search);
    params.set("filters[$or][2][planName][$containsi]", search);
    params.set("filters[$or][3][enrollment][firstName][$containsi]", search);
    params.set("filters[$or][4][enrollment][lastName][$containsi]", search);
  }
  const res = await fetch(`${process.env.STRAPI_URL}/api/payments?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Payments page failed: ${res.status}`);
  const json = await res.json();
  return {
    data: (json?.data ?? []) as PaymentData[],
    pagination: {
      page: json?.meta?.pagination?.page ?? page,
      pageSize: json?.meta?.pagination?.pageSize ?? pageSize,
      pageCount: json?.meta?.pagination?.pageCount ?? 0,
      total: json?.meta?.pagination?.total ?? 0,
    },
  };
}

export async function fetchPaymentsByEnrollment(
  enrollmentDocumentId: string,
  token: string
): Promise<PaymentData[]> {
  const res = await fetch(
    `${process.env.STRAPI_URL}/api/payments?filters[enrollmentDocumentId][$eq]=${enrollmentDocumentId}&populate=*&sort=createdAt:desc`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );


   if (!res.ok) {
     const errorText = await res.text();
     console.warn("Strapi API Error:", res.status, errorText);
     // Return empty array instead of throwing error for 403 and other fetch failures
     if (res.status === 403) {
       console.warn("Access denied fetching payments - returning empty list");
       return [];
     }
     return [];
   }
  const json = await res.json();
  const payments = json?.data || [];

  return payments.map(mapPayment);
}

export async function fetchAllPayments(token: string): Promise<PaymentData[]> {
  const pageSize = 100;
  let page = 1;
  let pageCount = 1;
  const allPayments: PaymentData[] = [];

  do {
    const res = await fetch(
      `${process.env.STRAPI_URL}/api/payments?populate=*&sort=createdAt:desc&pagination[page]=${page}&pagination[pageSize]=${pageSize}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      const errorText = await res.text();
      console.warn("Strapi API Error:", res.status, errorText);
      if (res.status === 403) {
        console.warn("Access denied fetching all payments - returning empty list");
        return [];
      }
      return allPayments;
    }

    const json = await res.json();
    const payments = json?.data || [];
    pageCount = json?.meta?.pagination?.pageCount ?? 1;

    allPayments.push(
      ...payments.map(mapPayment)
    );

    page += 1;
  } while (page <= pageCount);

  return allPayments;
}

export async function fetchPaymentsByUser(
  userId: number,
  token: string
): Promise<PaymentData[]> {
  const res = await fetch(
    `${process.env.STRAPI_URL}/api/payments?filters[userDocumentId][$eq]=${userId}&populate=*&sort=createdAt:desc`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );


   if (!res.ok) {
     const errorText = await res.text();
     console.warn("Strapi API Error:", res.status, errorText);
     // Return empty array instead of throwing error for 403 and other fetch failures
     if (res.status === 403) {
       console.warn("Access denied fetching user payments - returning empty list");
       return [];
     }
     return [];
   }
  const json = await res.json();
  const payments = json?.data || [];

  return payments.map(mapPayment);
}

export async function updatePayment(
  documentId: string,
  paymentData: Partial<CreatePaymentInput>,
  token: string
): Promise<{ id: number; documentId: string }> {
  const res = await fetch(
    `${process.env.STRAPI_URL}/api/payments/${documentId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ data: paymentData }),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const errorText = await res.text();
    console.error("Strapi API Error:", res.status, errorText);
    throw new Error(`Failed to update payment: ${res.status}`);
  }

  const json = await res.json();
  
  return {
    id: json.data.id,
    documentId: json.data.documentId,
  };
}

export async function deletePayment(
  documentId: string,
  token: string
): Promise<void> {
  const res = await fetch(
    `${process.env.STRAPI_URL}/api/payments/${documentId}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const errorText = await res.text();
    console.error("Strapi API Error:", res.status, errorText);
    throw new Error(`Failed to delete payment: ${res.status}`);
  }
}
