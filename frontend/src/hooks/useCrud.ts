import { useCallback, useEffect, useState } from "react";

export interface CrudService<T extends { id: string }, Input> {
  list: () => Promise<T[]>;
  create: (input: Input) => Promise<T>;
  update: (id: string, input: Input) => Promise<T>;
  remove: (id: string) => Promise<void>;
}

export interface UseCrudResult<T extends { id: string }, Input> {
  items: T[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  create: (input: Input) => Promise<T>;
  update: (id: string, input: Input) => Promise<T>;
  remove: (id: string) => Promise<void>;
}

export function useCrud<T extends { id: string }, Input>(
  service: CrudService<T, Input>,
): UseCrudResult<T, Input> {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const data = await service.list();
      setItems(data);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error cargando datos");
    } finally {
      setLoading(false);
    }
  }, [service]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const create = useCallback(
    async (input: Input) => {
      const created = await service.create(input);
      setItems((prev) => [...prev, created]);
      return created;
    },
    [service],
  );

  const update = useCallback(
    async (id: string, input: Input) => {
      const updated = await service.update(id, input);
      setItems((prev) => prev.map((item) => (item.id === id ? updated : item)));
      return updated;
    },
    [service],
  );

  const remove = useCallback(
    async (id: string) => {
      await service.remove(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    },
    [service],
  );

  return { items, loading, error, reload, create, update, remove };
}
