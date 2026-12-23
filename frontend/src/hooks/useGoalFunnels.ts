import { useCallback, useEffect, useRef, useState } from "react";
import {
  createGoalFunnel,
  listGoalFunnels,
  updateGoalFunnel,
} from "@/services/api/funnels";
import type {
  Funnel,
  FunnelCreateInput,
  FunnelUpdateInput,
} from "@/types/funnel";

export function useGoalFunnels(goalId: string | undefined) {
  const [items, setItems] = useState<Funnel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    if (!goalId) {
      requestId.current += 1;
      setItems([]);
      setLoading(false);
      setError(null);
      return;
    }

    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    setItems((current) =>
      current.length > 0 && current[0]?.goalId === goalId ? current : [],
    );

    try {
      const next = await listGoalFunnels(goalId);
      if (id !== requestId.current) return;
      setItems(next);
    } catch (err) {
      if (id !== requestId.current) return;
      setItems([]);
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los embudos del objetivo",
      );
    } finally {
      if (id === requestId.current) {
        setLoading(false);
      }
    }
  }, [goalId]);

  useEffect(() => {
    void reload();
    return () => {
      requestId.current += 1;
    };
  }, [reload]);

  const create = useCallback(
    async (input: FunnelCreateInput) => {
      if (!goalId) throw new Error("Falta el objetivo");
      const created = await createGoalFunnel(goalId, input);
      setItems((current) => [...current, created]);
      return created;
    },
    [goalId],
  );

  const update = useCallback(
    async (funnelId: string, input: FunnelUpdateInput) => {
      if (!goalId) throw new Error("Falta el objetivo");
      const updated = await updateGoalFunnel(goalId, funnelId, input);
      setItems((current) =>
        current.map((item) => (item.id === funnelId ? updated : item)),
      );
      return updated;
    },
    [goalId],
  );

  return { items, loading, error, reload, create, update };
}
