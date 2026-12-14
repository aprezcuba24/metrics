import type { ApiKey, ApiKeyCreated, CreateApiKeyInput } from "../../types/apiKey";
import { apiFetch } from "./client";

export async function listApiKeys(): Promise<ApiKey[]> {
  const data = await apiFetch<{ items: ApiKey[] }>("/v1/api-keys");
  return data.items;
}

export function createApiKey(input: CreateApiKeyInput): Promise<ApiKeyCreated> {
  return apiFetch<ApiKeyCreated>("/v1/api-keys", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function revokeApiKey(id: string): Promise<void> {
  return apiFetch<void>(`/v1/api-keys/${id}`, { method: "DELETE" });
}
