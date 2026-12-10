import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../backend/src/app.js";
import * as tenantsService from "../../../backend/src/services/tenants.js";

vi.mock("../../../backend/src/services/tenants.js");

function makeEnv(claims?: Record<string, string>) {
  return {
    event: {
      requestContext: {
        authorizer: {
          jwt: {
            claims: claims ?? {},
            scopes: [],
          },
        },
      },
    },
  };
}

describe("settings route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("devuelve 200 con la configuración del tenant", async () => {
    vi.mocked(tenantsService.getSettings).mockResolvedValue({
      tenantId: "t-1",
      name: "ana",
      ownerEmail: "ana@ejemplo.com",
      publicKey: "pk_123",
      allowedOrigins: [],
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const response = await app.request(
      "/v1/settings",
      undefined,
      makeEnv({ "custom:tenantId": "t-1" }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      tenantId: "t-1",
      publicKey: "pk_123",
    });
  });

  it("devuelve 401 si no hay custom:tenantId en el JWT", async () => {
    const response = await app.request("/v1/settings", undefined, makeEnv({}));
    expect(response.status).toBe(401);
  });

  it("PUT /v1/settings normaliza, deduplica y guarda allowedOrigins", async () => {
    vi.mocked(tenantsService.updateSettings).mockResolvedValue({
      tenantId: "t-1",
      name: "ana",
      ownerEmail: "ana@ejemplo.com",
      publicKey: "pk_123",
      allowedOrigins: ["https://miapp.com"],
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const response = await app.request(
      "/v1/settings",
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          allowedOrigins: ["https://miapp.com/ruta", "https://miapp.com"],
        }),
      },
      makeEnv({ "custom:tenantId": "t-1" }),
    );

    expect(response.status).toBe(200);
    expect(tenantsService.updateSettings).toHaveBeenCalledWith("t-1", {
      allowedOrigins: ["https://miapp.com"],
    });
  });

  it("PUT /v1/settings devuelve 400 si algún origen es inválido", async () => {
    const response = await app.request(
      "/v1/settings",
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ allowedOrigins: ["no-es-url"] }),
      },
      makeEnv({ "custom:tenantId": "t-1" }),
    );

    expect(response.status).toBe(400);
  });
});
