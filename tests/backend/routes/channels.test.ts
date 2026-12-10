import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../backend/src/app.js";
import * as service from "../../../backend/src/services/channels.js";

vi.mock("../../../backend/src/services/channels.js");

function makeEnv(tenantId?: string) {
  return {
    event: {
      requestContext: {
        authorizer: {
          jwt: {
            claims: tenantId ? { "custom:tenantId": tenantId } : {},
            scopes: [],
          },
        },
      },
    },
  };
}

describe("channels routes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("despacha GET /v1/channels con el tenantId del JWT", async () => {
    vi.mocked(service.listTenantChannels).mockResolvedValue([]);
    const res = await app.request("/v1/channels", undefined, makeEnv("t-1"));
    expect(res.status).toBe(200);
    expect(service.listTenantChannels).toHaveBeenCalledWith("t-1");
  });

  it("despacha POST /v1/channels y devuelve 201", async () => {
    vi.mocked(service.createTenantChannel).mockResolvedValue({
      id: "ch-1",
      tenantId: "t-1",
      name: "FB",
      network: "facebook",
      audienceSize: 100,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const res = await app.request(
      "/v1/channels",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "FB", network: "facebook", audienceSize: 100 }),
      },
      makeEnv("t-1"),
    );
    expect(res.status).toBe(201);
  });

  it("devuelve 401 sin tenantId y 400 con payload inválido", async () => {
    const unauth = await app.request("/v1/channels", undefined, makeEnv());
    expect(unauth.status).toBe(401);

    const invalid = await app.request(
      "/v1/channels",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "", network: "facebook", audienceSize: -5 }),
      },
      makeEnv("t-1"),
    );
    expect(invalid.status).toBe(400);
  });

  it("despacha DELETE /v1/channels/{id} y devuelve 204", async () => {
    vi.mocked(service.deleteTenantChannel).mockResolvedValue();
    const res = await app.request(
      "/v1/channels/ch-1",
      { method: "DELETE" },
      makeEnv("t-1"),
    );
    expect(res.status).toBe(204);
    expect(service.deleteTenantChannel).toHaveBeenCalledWith("t-1", "ch-1");
  });
});
