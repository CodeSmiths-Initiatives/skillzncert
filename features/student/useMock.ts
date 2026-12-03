"use client";

import { useCallback, useEffect, useState } from "react";

/** Loads a flag-only mock section through its server action. */
export function useMockData<T>(load: () => Promise<{ ok: true; data: T } | { ok: false; message: string }>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await load();
      if (r.ok) setData(r.data);
      else setError(r.message);
    } catch {
      setError("We couldn't load this section. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, error, loading, reload };
}
