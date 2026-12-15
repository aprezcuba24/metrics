import { useCallback, useEffect, useState } from "react";
import { getPagesStats } from "@/services/api/stats";
import type { PagesStatsResponse } from "@/types/stats";

export function usePagesStats(days: number) {
  const [data, setData] = useState<PagesStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getPagesStats(days));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las páginas más visitadas",
      );
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}
