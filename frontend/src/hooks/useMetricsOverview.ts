import { useCallback, useEffect, useState } from "react";
import { getBrowserTimeZone } from "@/lib/format";
import { getOverviewStats } from "@/services/api/stats";
import type { OverviewStatsResponse } from "@/types/stats";

export function useMetricsOverview() {
  const [data, setData] = useState<OverviewStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tz = getBrowserTimeZone();
      setData(await getOverviewStats(tz));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron cargar las métricas",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}
