import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, MetricsApiClient } from "../../mcp/src/client.js";

describe("MetricsApiClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("envía x-mt-api-key y parsea JSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ tenantId: "t-1" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new MetricsApiClient({
      apiUrl: "https://r.vendelo360.app",
      apiKey: "mk_secret",
    });
    const data = await client.request<{ tenantId: string }>("/v1/settings");

    expect(data).toEqual({ tenantId: "t-1" });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://r.vendelo360.app/v1/settings",
      expect.objectContaining({
        headers: expect.any(Headers),
      }),
    );
    const headers = fetchMock.mock.calls[0]![1].headers as Headers;
    expect(headers.get("x-mt-api-key")).toBe("mk_secret");
  });

  it("propaga errores HTTP de la API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({ error: "Conflict" }),
      }),
    );

    const client = new MetricsApiClient({
      apiUrl: "https://r.vendelo360.app",
      apiKey: "mk_secret",
    });

    await expect(client.request("/v1/channels/c1", { method: "DELETE" })).rejects.toEqual(
      expect.objectContaining({ status: 409, message: "Conflict" }),
    );
    await expect(
      client.request("/v1/channels/c1", { method: "DELETE" }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
