import { getAuthAdapter } from "../auth";

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const apiUrl = import.meta.env.VITE_API_URL ?? "";
  const token = await getAuthAdapter().getIdToken();

  const headers = new Headers(init.headers);
  if (!headers.has("content-type") && init.body) {
    headers.set("content-type", "application/json");
  }
  if (token) {
    headers.set("authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Error HTTP ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
