"use client";

import { useCallback, useEffect, useState } from "react";
import { getPaymentsPageAction } from "@/actions/admin/admin.actions";
import type { PaymentsPage } from "@/lib/services/payment.service";

/** Admin payment history: paged and filtered on the server (Strapi), never all at once. */
export function usePaymentHistory() {
  const [filters, setFiltersState] = useState({ search: "", planId: "", from: "", to: "" });
  const [debounced, setDebounced] = useState(filters.search);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaymentsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(filters.search.trim()), 400);
    return () => clearTimeout(t);
  }, [filters.search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const r = await getPaymentsPageAction({ page, pageSize: 20, search: debounced, planId: filters.planId || undefined, from: filters.from || undefined, to: filters.to || undefined }).catch(
      () => ({ ok: false as const, message: "We couldn't load payments. Check your connection and try again." })
    );
    if (r.ok) setData(r.data);
    else setError(r.message);
    setLoading(false);
  }, [page, debounced, filters.planId, filters.from, filters.to]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load on filter/page change
    void load();
  }, [load]);

  const setFilters = (f: Partial<typeof filters>) => {
    setFiltersState((x) => ({ ...x, ...f }));
    setPage(1);
  };

  return { filters, setFilters, page, setPage, data, loading, error, reload: load };
}
