import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, MetricsApiClient } from "../../mcp/src/client.js";
import {
  buildFunnelInstallText,
  buildStepExamples,
  createGoalFunnel,
  listGoalFunnels,
  updateGoalFunnel,
} from "../../mcp/src/tools/funnels.js";
import type { Funnel } from "../../mcp/src/types.js";

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function funnel(overrides: Partial<Funnel> = {}): Funnel {
  return {
    id: "f1",
    tenantId: "t-1",
    goalId: "g1",
    name: "Registro",
    steps: ["view_signup", "start_signup", "signup"],
    windowDays: 7,
    active: true,
    version: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function client() {
  return new MetricsApiClient({
    apiUrl: "https://r.vendelo360.app",
    apiKey: "mk_secret",
  });
}

describe("funnels", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("crea un embudo con plazo de 7 días por defecto", async () => {
    const created = funnel();
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = String(url).replace("https://r.vendelo360.app", "");
      const method = init?.method ?? "GET";
      if (path === "/v1/goals/g1/funnels" && method === "GET") {
        return jsonResponse(200, {
          items: [
            funnel({
              id: "sale",
              name: "Venta",
              steps: ["view_item", "add_to_cart", "begin_checkout", "purchase"],
            }),
          ],
        });
      }
      if (path === "/v1/goals/g1/funnels" && method === "POST") {
        expect(JSON.parse(String(init?.body))).toEqual({
          name: "Registro",
          steps: ["view_signup", "start_signup", "signup"],
          windowDays: 7,
        });
        return jsonResponse(201, created);
      }
      throw new Error(`Unexpected ${method} ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await createGoalFunnel(client(), {
      goalId: "g1",
      name: " Registro ",
      steps: ["view_signup", "start_signup", "signup"],
    });

    expect(result.created).toBe(true);
    expect(result.funnel.id).toBe("f1");
    expect(result.stepExamples.map((item) => item.step)).toEqual([
      "view_signup",
      "start_signup",
      "signup",
    ]);
    expect(result.stepExamples[0]?.code).toContain('mt?.event("view_signup"');
    expect(result.install).toBe(
      buildFunnelInstallText("g1", created.steps),
    );
    expect(result.install).toContain("no envía eventos");
    expect(result.install).toContain("g1");
  });

  it("reutiliza un embudo con los mismos pasos y plazo", async () => {
    const existing = funnel();
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (method === "GET") {
        return jsonResponse(200, { items: [existing] });
      }
      throw new Error(`Unexpected ${method}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await createGoalFunnel(client(), {
      goalId: "g1",
      name: "Otro nombre",
      steps: ["view_signup", "start_signup", "signup"],
      windowDays: 7,
    });

    expect(result.created).toBe(false);
    expect(result.funnel.id).toBe("f1");
    expect(result.note).toBeUndefined();
    expect(fetchMock.mock.calls.some((call) => call[1]?.method === "POST")).toBe(
      false,
    );
  });

  it("no reactiva un embudo desactivado con la misma definición", async () => {
    const existing = funnel({ active: false });
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if ((init?.method ?? "GET") === "GET") {
        return jsonResponse(200, { items: [existing] });
      }
      throw new Error("no debería escribir");
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await createGoalFunnel(client(), {
      goalId: "g1",
      name: "Registro",
      steps: ["view_signup", "start_signup", "signup"],
    });

    expect(result.created).toBe(false);
    expect(result.funnel.active).toBe(false);
    expect(result.note).toContain("desactivado");
    expect(result.note).toContain("update_funnel");
  });

  it("rechaza el mismo nombre con otra definición", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if ((init?.method ?? "GET") === "GET") {
        return jsonResponse(200, { items: [funnel()] });
      }
      throw new Error("no debería escribir");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createGoalFunnel(client(), {
        goalId: "g1",
        name: "Registro",
        steps: ["view_signup", "signup"],
        windowDays: 7,
      }),
    ).rejects.toThrow(/update_funnel/);
  });

  it("completa los campos omitidos al editar", async () => {
    const current = funnel();
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = String(url).replace("https://r.vendelo360.app", "");
      const method = init?.method ?? "GET";
      if (path === "/v1/goals/g1/funnels" && method === "GET") {
        return jsonResponse(200, { items: [current] });
      }
      if (path === "/v1/goals/g1/funnels/f1" && method === "PUT") {
        expect(JSON.parse(String(init?.body))).toEqual({
          name: "Registro",
          steps: ["view_signup", "start_signup", "signup"],
          windowDays: 7,
          active: false,
        });
        return jsonResponse(200, { ...current, active: false });
      }
      throw new Error(`Unexpected ${method} ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await updateGoalFunnel(client(), {
      goalId: "g1",
      funnelId: "f1",
      active: false,
    });

    expect(result.funnel.active).toBe(false);
    expect(result.install).toContain("mt?.event");
  });

  it("responde si el embudo no existe", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(200, { items: [funnel()] })),
    );

    await expect(
      updateGoalFunnel(client(), {
        goalId: "g1",
        funnelId: "missing",
        name: "Otro",
      }),
    ).rejects.toThrow("Embudo no encontrado");
  });

  it("propaga 404 y 409 de la API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(404, { error: "Objetivo no encontrado" }),
      ),
    );
    await expect(listGoalFunnels(client(), "missing")).rejects.toMatchObject({
      status: 404,
      message: "Objetivo no encontrado",
    });

    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if ((init?.method ?? "GET") === "GET") {
        return jsonResponse(200, { items: [] });
      }
      return jsonResponse(409, {
        error: "Este objetivo ya tiene el máximo de 5 embudos",
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createGoalFunnel(client(), {
        goalId: "g1",
        name: "Registro",
        steps: ["view_signup", "signup"],
      }),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      createGoalFunnel(client(), {
        goalId: "g1",
        name: "Registro",
        steps: ["view_signup", "signup"],
      }),
    ).rejects.toMatchObject({
      status: 409,
      message: "Este objetivo ya tiene el máximo de 5 embudos",
    });
  });

  it("la compra del embudo se instrumenta con mt.track", () => {
    const examples = buildStepExamples([
      "view_item",
      "add_to_cart",
      "begin_checkout",
      "purchase",
    ]);
    expect(examples[0]?.code).toContain('mt?.event("view_item"');
    expect(examples[3]?.code).toContain(
      'mt?.track("purchase", { value, orderId, item })',
    );
    expect(examples[3]?.code).not.toContain("mt?.event");

    const install = buildFunnelInstallText("g1", [
      "view_item",
      "purchase",
    ]);
    expect(install).toContain('track("purchase"');
    expect(install).toContain("orderId");
    expect(install).toContain("no se emite ya");
    expect(install).toContain("POST /v1/events");
  });
});
