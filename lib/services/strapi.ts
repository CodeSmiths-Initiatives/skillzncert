import "server-only";

/**
 * Small helper for the new-feature services. Server-side only. Throws StrapiError with
 * Strapi's own message (already written to be readable in our controllers) on failure.
 */
export class StrapiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "StrapiError";
  }
}

type Query = Record<string, string | number | boolean | undefined>;

export async function strapi<T = unknown>(
  token: string,
  path: string,
  { method = "GET", query, body }: { method?: string; query?: Query; body?: unknown } = {}
): Promise<T> {
  const url = new URL(`${process.env.STRAPI_URL}/api${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) url.searchParams.append(key, String(value));
  }
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (res.status === 204) return null as T;
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new StrapiError(json?.error?.message || `Request failed (${res.status})`, res.status);
  }
  return json as T;
}

export const isNotFound = (error: unknown) => error instanceof StrapiError && error.status === 404;

/** Reads every page of a list (Strapi caps a page at 100). */
export async function strapiAll<T>(token: string, path: string, query: Query = {}): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; ; page += 1) {
    const json = await strapi<{ data: T[]; meta?: { pagination?: { pageCount?: number } } }>(token, path, {
      query: { ...query, "pagination[page]": page, "pagination[pageSize]": 100 },
    });
    out.push(...(json?.data ?? []));
    if (page >= (json?.meta?.pagination?.pageCount ?? 1)) return out;
  }
}
