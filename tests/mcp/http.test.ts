import { afterEach, describe, expect, it, vi } from "vitest";
import { handleMcpHttp } from "../../mcp/src/http.js";

describe("handleMcpHttp", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("responde 401 si falta x-mt-api-key", async () => {
    const response = await handleMcpHttp(
      new Request("https://r.vendelo360.app/mcp", { method: "POST" }),
      "https://r.vendelo360.app",
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  it("responde 401 si la clave no empieza por mk_", async () => {
    const response = await handleMcpHttp(
      new Request("https://r.vendelo360.app/mcp", {
        method: "POST",
        headers: { "x-mt-api-key": "pk_public" },
      }),
      "https://r.vendelo360.app",
    );
    expect(response.status).toBe(401);
  });

  it("acepta initialize con clave válida", async () => {
    const response = await handleMcpHttp(
      new Request("https://r.vendelo360.app/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          "x-mt-api-key": "mk_testkey1234567890abcdef",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2024-11-05",
            capabilities: {},
            clientInfo: { name: "test", version: "1.0.0" },
          },
        }),
      }),
      "https://r.vendelo360.app",
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      result?: { serverInfo?: { name?: string } };
      error?: unknown;
    };
    expect(body.error).toBeUndefined();
    expect(body.result?.serverInfo?.name).toBe("metrics");
  });
});
