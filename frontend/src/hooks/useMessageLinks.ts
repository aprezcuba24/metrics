import { useCallback, useEffect, useState } from "react";
import { listMessageLinks } from "../services/api/links";
import type { MessageLink } from "../types/link";

export function useMessageLinks(messageId: string | null) {
  const [items, setItems] = useState<MessageLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!messageId) {
      setItems([]);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const links = await listMessageLinks(messageId);
      setItems(links);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron cargar los enlaces",
      );
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [messageId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { items, loading, error, reload };
}
