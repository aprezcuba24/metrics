import { useCallback, useEffect, useState } from "react";
import { getSettings, updateSettings } from "../services/api/settings";
import type { TenantSettings } from "../types/settings";

export interface UseSettingsResult {
  settings: TenantSettings | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  saveAllowedOrigins: (origins: string[]) => Promise<boolean>;
}

export function useSettings(): UseSettingsResult {
  const [settings, setSettings] = useState<TenantSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getSettings()
      .then((data) => {
        if (active) {
          setSettings(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Error cargando datos");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const saveAllowedOrigins = useCallback(async (origins: string[]) => {
    setSaving(true);
    setError(null);
    try {
      const updated = await updateSettings(origins);
      setSettings(updated);
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error guardando orígenes");
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  return { settings, loading, saving, error, saveAllowedOrigins };
}
