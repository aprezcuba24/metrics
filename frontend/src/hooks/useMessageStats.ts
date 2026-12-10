import { useCallback, useEffect, useState } from "react";
import { getBrowserTimeZone } from "@/lib/format";
import { getMessageStats } from "@/services/api/stats";
import type { MessageStatsResponse } from "@/types/stats";

export function useMessageStats(messageId: string | undefined) {
  const [data, setData] = useState<MessageStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!messageId) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const tz = getBrowserTimeZone();
      setData(await getMessageStats(messageId, tz));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las métricas del mensaje",
      );
    } finally {
      setLoading(false);
    }
  }, [messageId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}
