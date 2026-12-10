import type { TenantSettings } from "../../types/settings";
import { apiFetch } from "./client";

export function getSettings(): Promise<TenantSettings> {
  return apiFetch<TenantSettings>("/v1/settings");
}
