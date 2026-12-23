import { afterEach, describe, expect, it, vi } from "vitest";
import { MetricsApiClient } from "../../mcp/src/client.js";
import {
  buildInstallText,
  buildSnippet,
  configureSite,
} from "../../mcp/src/tools/configureSite.js";

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe("configureSite", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("crea origen y objetivo cuando el sitio no tiene métricas", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = String(url).replace("https://r.vendelo360.app", "");
      const method = init?.method ?? "GET";

      if (path === "/v1/settings" && method === "GET") {
        return jsonResponse(200, {
          tenantId: "t-1",
          name: "ana",
          ownerEmail: "ana@ejemplo.com",
          publicKey: "pk_live_abc",
          allowedOrigins: [],
          createdAt: "2026-01-01T00:00:00.000Z",
        });
      }
      if (path === "/v1/settings" && method === "PUT") {
        return jsonResponse(200, {
          tenantId: "t-1",
          name: "ana",
          ownerEmail: "ana@ejemplo.com",
          publicKey: "pk_live_abc",
          allowedOrigins: ["https://tienda.ejemplo.com"],
          createdAt: "2026-01-01T00:00:00.000Z",
        });
      }
      if (path === "/v1/goals" && method === "GET") {
        return jsonResponse(200, { items: [] });
      }
      if (path === "/v1/goals" && method === "POST") {
        return jsonResponse(201, {
          id: "g1",
          tenantId: "t-1",
          name: "tienda.ejemplo.com",
          type: "app",
          url: "https://tienda.ejemplo.com",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        });
      }
      throw new Error(`Unexpected ${method} ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new MetricsApiClient({
      apiUrl: "https://r.vendelo360.app",
      apiKey: "mk_secret",
    });

    const result = await configureSite(client, {
      siteUrl: "https://tienda.ejemplo.com",
    });

    expect(result.created).toEqual({
      origin: true,
      goal: true,
      channel: false,
      message: false,
    });
    expect(result.publicKey).toBe("pk_live_abc");
    expect(result.snippet).toBe(
      buildSnippet("https://r.vendelo360.app", "pk_live_abc"),
    );
    expect(result.install).toBe(buildInstallText());
    expect(result.trackExample).toBe('window.mt?.track("signup", { value: 1 })');
    expect(result.eventExample).toContain('mt?.event("share"');
    expect(result.eventExample).toContain('id: "arroz-1kg"');
    expect(result.install).toContain("mt.event");
    expect(result.install).toContain("orderId");
    expect(result.install).toContain("view_item");
    expect(result.install).toContain("goal.id");
    expect(result.install).toContain("create_funnel");
    expect(result.install).toContain("explain_event");
    expect(result.snippet).toContain('data-key="pk_live_abc"');
    expect(result.links).toBeUndefined();
  });

  it("install explica mt.event, la compra con orderId y el site de una apk", () => {
    const text = buildInstallText();
    expect(text).toContain("mt.event");
    expect(text).toContain("no suma conversiones");
    expect(text).toContain("orderId");
    expect(text).toContain("view_item");
    expect(text).toContain("share");
    expect(text).toContain("No se envían datos personales");
    expect(text).toContain("goal.id");
    expect(text).toContain("create_funnel");
    expect(text).toContain("explain_event");
  });

  it("no duplica origen ni objetivo en una segunda llamada", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = String(url).replace("https://r.vendelo360.app", "");
      const method = init?.method ?? "GET";

      if (path === "/v1/settings" && method === "GET") {
        return jsonResponse(200, {
          tenantId: "t-1",
          name: "ana",
          ownerEmail: "ana@ejemplo.com",
          publicKey: "pk_live_abc",
          allowedOrigins: ["https://tienda.ejemplo.com"],
          createdAt: "2026-01-01T00:00:00.000Z",
        });
      }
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

    const client = new MetricsApiClient({
      apiUrl: "https://r.vendelo360.app",
      apiKey: "mk_secret",
    });

    const result = await configureSite(client, {
      siteUrl: "https://tienda.ejemplo.com",
    });

    expect(result.created.origin).toBe(false);
    expect(result.created.goal).toBe(false);
    expect(result.goal.id).toBe("g1");
    expect(
      fetchMock.mock.calls.some(
        (call) => (call[1] as RequestInit | undefined)?.method === "PUT",
      ),
    ).toBe(false);
    expect(
      fetchMock.mock.calls.some(
        (call) => (call[1] as RequestInit | undefined)?.method === "POST",
      ),
    ).toBe(false);
  });

  it("crea canal, mensaje y enlaces cuando se pasan", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = String(url).replace("https://r.vendelo360.app", "");
      const method = init?.method ?? "GET";

      if (path === "/v1/settings" && method === "GET") {
        return jsonResponse(200, {
          tenantId: "t-1",
          name: "ana",
          ownerEmail: "ana@ejemplo.com",
          publicKey: "pk_live_abc",
          allowedOrigins: ["https://tienda.ejemplo.com"],
          createdAt: "2026-01-01T00:00:00.000Z",
        });
      }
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
      if (path === "/v1/channels" && method === "GET") {
        return jsonResponse(200, { items: [] });
      }
      if (path === "/v1/channels" && method === "POST") {
        return jsonResponse(201, {
          id: "c1",
          tenantId: "t-1",
          name: "Instagram marca",
          network: "instagram",
          audienceSize: 12000,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        });
      }
      if (path === "/v1/messages" && method === "GET") {
        return jsonResponse(200, { items: [] });
      }
      if (path === "/v1/messages" && method === "POST") {
        return jsonResponse(201, {
          id: "m1",
          tenantId: "t-1",
          title: "Rebajas de diciembre",
          text: "Texto",
          publishedAt: null,
          channelIds: ["c1"],
          goalIds: ["g1"],
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        });
      }
      if (path === "/v1/messages/m1/links" && method === "GET") {
        return jsonResponse(200, {
          items: [
            {
              code: "k7Qm2p",
              kind: "app",
              url: "https://tienda.ejemplo.com?mt=k7Qm2p",
              active: true,
            },
          ],
        });
      }
      throw new Error(`Unexpected ${method} ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new MetricsApiClient({
      apiUrl: "https://r.vendelo360.app",
      apiKey: "mk_secret",
    });

    const result = await configureSite(client, {
      siteUrl: "https://tienda.ejemplo.com",
      channel: {
        name: "Instagram marca",
        network: "instagram",
        audienceSize: 12000,
      },
      message: {
        title: "Rebajas de diciembre",
        text: "Texto",
      },
    });

    expect(result.created.channel).toBe(true);
    expect(result.created.message).toBe(true);
    expect(result.links?.[0]?.url).toBe(
      "https://tienda.ejemplo.com?mt=k7Qm2p",
    );
  });
});
