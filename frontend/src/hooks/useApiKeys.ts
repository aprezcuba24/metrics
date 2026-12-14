import { useCallback, useEffect, useState } from "react";
import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
} from "../services/api/apiKeys";
import type { ApiKey, ApiKeyCreated } from "../types/apiKey";

export interface UseApiKeysResult {
  keys: ApiKey[];
  loading: boolean;
  creating: boolean;
  revokingId: string | null;
  error: string | null;
  createdSecret: ApiKeyCreated | null;
  create: (name: string) => Promise<boolean>;
  revoke: (id: string) => Promise<boolean>;
  clearCreatedSecret: () => void;
}

export function useApiKeys(): UseApiKeysResult {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [createdSecret, setCreatedSecret] = useState<ApiKeyCreated | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    listApiKeys()
      .then((items) => {
        if (active) {
          setKeys(items);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Error cargando claves",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const create = useCallback(async (name: string) => {
    setCreating(true);
    setError(null);
    try {
      const created = await createApiKey({ name });
      setKeys((prev) => [
        { id: created.id, name: created.name, prefix: created.prefix, createdAt: created.createdAt },
        ...prev,
      ]);
      setCreatedSecret(created);
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error creando clave");
      return false;
    } finally {
      setCreating(false);
    }
  }, []);

  const revoke = useCallback(async (id: string) => {
    setRevokingId(id);
    setError(null);
    try {
      await revokeApiKey(id);
      setKeys((prev) => prev.filter((key) => key.id !== id));
      setCreatedSecret((prev) => (prev?.id === id ? null : prev));
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error revocando clave");
      return false;
    } finally {
      setRevokingId(null);
    }
  }, []);

  const clearCreatedSecret = useCallback(() => {
    setCreatedSecret(null);
  }, []);

  return {
    keys,
    loading,
    creating,
    revokingId,
    error,
    createdSecret,
    create,
    revoke,
    clearCreatedSecret,
  };
}
