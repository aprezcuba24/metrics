import type { McpConfig } from "./config.js";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class MetricsApiClient {
  constructor(private readonly config: McpConfig) {}

  async request<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const headers = new Headers(init.headers);
    if (!headers.has("content-type") && init.body) {
      headers.set("content-type", "application/json");
    }
    headers.set("x-mt-api-key", this.config.apiKey);

    const response = await fetch(`${this.config.apiUrl}${path}`, {
      ...init,
      headers,
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      throw new ApiError(
        response.status,
        body.error ?? `Error HTTP ${response.status}`,
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  get apiUrl(): string {
    return this.config.apiUrl;
  }
}
