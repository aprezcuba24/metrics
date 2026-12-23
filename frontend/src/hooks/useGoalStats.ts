import { useCallback, useEffect, useRef, useState } from "react";
import { getGoalStats } from "@/services/api/stats";
import type { GoalStatsResponse } from "@/types/stats";

export function useGoalStats(goalId: string | undefined, days: number) {
  const [data, setData] = useState<GoalStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    if (!goalId) {
      requestId.current += 1;
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    setData((current) =>
      current && current.goal.id === goalId && current.days === days
        ? current
        : null,
    );

    try {
      const next = await getGoalStats(goalId, days);
      if (id !== requestId.current) return;
      setData(next);
    } catch (err) {
      if (id !== requestId.current) return;
      setData(null);
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las métricas del objetivo",
      );
    } finally {
      if (id === requestId.current) {
        setLoading(false);
      }
    }
  }, [goalId, days]);

  useEffect(() => {
    void reload();
    return () => {
      requestId.current += 1;
    };
  }, [reload]);

  return { data, loading, error, reload };
}
