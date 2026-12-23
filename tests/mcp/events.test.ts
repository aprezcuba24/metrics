import { afterEach, describe, expect, it, vi } from "vitest";
import { MetricsApiClient } from "../../mcp/src/client.js";
import {
  buildEventCode,
  explainEvent,
} from "../../mcp/src/tools/events.js";

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function client() {
  return new MetricsApiClient({
    apiUrl: "https://r.vendelo360.app",
    apiKey: "mk_secret",
  });
}

describe("explainEvent", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("explica share con mt.event, item y sin enviar el evento", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await explainEvent(client(), { name: " share " });

    expect(result.name).toBe("share");
    expect(result.kind).toBe("event");
    expect(result.code).toContain('mt?.event("share"');
    expect(result.example).toContain('id: "arroz-1kg"');
    expect(result.example).toContain('method: "whatsapp"');
    expect(result.configured).toBeNull();
    expect(result.install).toContain("no suma conversiones");
    expect(result.install).toContain("No hace falta crear un embudo");
    expect(result.install).toContain("no se emite ya");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("la compra usa mt.track y orderId aunque no se pida conversión", async () => {
    const built = buildEventCode("purchase");
    expect(built.kind).toBe("conversion");
    expect(built.code).toContain('mt?.track("purchase"');
    expect(built.code).toContain("orderId");
    expect(built.code).not.toContain("mt?.event");

    const result = await explainEvent(client(), { name: "purchase" });
    expect(result.kind).toBe("conversion");
    expect(result.install).toContain("orderId");
  });

  it("una conversión pedida usa mt.track", async () => {
    const result = await explainEvent(client(), {
      name: "signup",
      conversion: true,
    });
    expect(result.kind).toBe("conversion");
    expect(result.code).toBe('window.mt?.track("signup", { value })');
    expect(result.example).toContain("value: 1");
  });

  it("con siteUrl incluye el objetivo app y no crea nada", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = String(url).replace("https://r.vendelo360.app", "");
      const method = init?.method ?? "GET";
      if (path === "/v1/goals" && method === "GET") {
        return jsonResponse(200, {
          items: [
            {
              id: "g1",
              tenantId: "t-1",
              name: "tienda.ejemplo.com",
              type: "app",
              url: "https://tienda.ejemplo.com",
              createdAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        });
      }
      throw new Error(`Unexpected ${method} ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await explainEvent(client(), {
      name: "share",
      siteUrl: "https://tienda.ejemplo.com/producto/arroz",
    });

    expect(result.configured).toBe(true);
    expect(result.goal?.id).toBe("g1");
    expect(result.install).toContain("g1");
    expect(
      fetchMock.mock.calls.some(
        (call) => (call[1] as RequestInit | undefined)?.method === "POST",
      ),
    ).toBe(false);
  });

  it("si el sitio no tiene objetivo, indica configure_site", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(200, { items: [] })),
    );

    const result = await explainEvent(client(), {
      name: "share",
      siteUrl: "https://tienda.ejemplo.com",
    });

    expect(result.configured).toBe(false);
    expect(result.goal).toBeUndefined();
    expect(result.install).toContain("configure_site");
    expect(result.code).toContain('mt?.event("share"');
  });
});
