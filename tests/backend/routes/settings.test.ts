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
});
