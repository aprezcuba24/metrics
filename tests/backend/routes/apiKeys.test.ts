import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../backend/src/app.js";
import * as apiKeysService from "../../../backend/src/services/apiKeys.js";
import * as tenantsService from "../../../backend/src/services/tenants.js";

vi.mock("../../../backend/src/services/apiKeys.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../backend/src/services/apiKeys.js")>();
  return {
    ...actual,
    listTenantApiKeys: vi.fn(),
    createTenantApiKey: vi.fn(),
    revokeTenantApiKey: vi.fn(),
    resolveTenantIdByApiKey: vi.fn(),
  };
});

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

describe("api-keys routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STAGE = "local";
    delete process.env.COGNITO_USER_POOL_ID;
  });

  it("GET /v1/api-keys lista sin secreto", async () => {
    vi.mocked(apiKeysService.listTenantApiKeys).mockResolvedValue([
      {
        id: "k-1",
        name: "Cursor",
        prefix: "mk_abcdef12",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    const response = await app.request(
      "/v1/api-keys",
      undefined,
      makeEnv({ "custom:tenantId": "t-1" }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      items: [
        {
          id: "k-1",
          name: "Cursor",
          prefix: "mk_abcdef12",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    });
  });

  it("POST /v1/api-keys devuelve el secreto una sola vez", async () => {
    vi.mocked(apiKeysService.createTenantApiKey).mockResolvedValue({
      id: "k-1",
      name: "Cursor",
      prefix: "mk_abcdef12",
      createdAt: "2026-01-01T00:00:00.000Z",
      secret: "mk_abcdef12secretvalue",
    });

    const response = await app.request(
      "/v1/api-keys",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Cursor" }),
      },
      makeEnv({ "custom:tenantId": "t-1" }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      id: "k-1",
      secret: "mk_abcdef12secretvalue",
    });
  });

  it("DELETE /v1/api-keys/:id revoca", async () => {
    vi.mocked(apiKeysService.revokeTenantApiKey).mockResolvedValue();

    const response = await app.request(
      "/v1/api-keys/k-1",
      { method: "DELETE" },
      makeEnv({ "custom:tenantId": "t-1" }),
    );

    expect(response.status).toBe(204);
    expect(apiKeysService.revokeTenantApiKey).toHaveBeenCalledWith("t-1", "k-1");
  });

  it("rechaza /v1/api-keys con x-mt-api-key", async () => {
    vi.mocked(apiKeysService.resolveTenantIdByApiKey).mockResolvedValue("t-1");

    const response = await app.request("/v1/api-keys", {
      headers: { "x-mt-api-key": "mk_secret" },
    });

    expect(response.status).toBe(401);
  });

  it("acepta x-mt-api-key en otra ruta privada", async () => {
    vi.mocked(apiKeysService.resolveTenantIdByApiKey).mockResolvedValue("t-1");
    vi.mocked(tenantsService.getSettings).mockResolvedValue({
      tenantId: "t-1",
      name: "ana",
      ownerEmail: "ana@ejemplo.com",
      publicKey: "pk_123",
      allowedOrigins: [],
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const response = await app.request("/v1/settings", {
      headers: { "x-mt-api-key": "mk_secret" },
    });

    expect(response.status).toBe(200);
    expect(apiKeysService.resolveTenantIdByApiKey).toHaveBeenCalledWith(
      "mk_secret",
    );
  });
});
