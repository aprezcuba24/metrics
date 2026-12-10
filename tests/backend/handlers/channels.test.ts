import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler } from "../../../backend/src/handlers/channels.js";
import * as service from "../../../backend/src/services/channels.js";

vi.mock("../../../backend/src/services/channels.js");

function makeEvent(
  routeKey: string,
  opts: {
    tenantId?: string;
    body?: unknown;
    id?: string;
  } = {},
) {
  return {
    routeKey,
    pathParameters: opts.id ? { id: opts.id } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    requestContext: {
      authorizer: {
        jwt: {
          claims: opts.tenantId ? { "custom:tenantId": opts.tenantId } : {},
          scopes: [],
        },
      },
    },
  } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
}

describe("channels handler", () => {
  beforeEach(() => vi.clearAllMocks());

  it("despacha GET /v1/channels con el tenantId del JWT", async () => {
    vi.mocked(service.listTenantChannels).mockResolvedValue([]);
    const res = await handler(makeEvent("GET /v1/channels", { tenantId: "t-1" }));
    expect(res.statusCode).toBe(200);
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
    const res = await handler(
      makeEvent("POST /v1/channels", {
        tenantId: "t-1",
        body: { name: "FB", network: "facebook", audienceSize: 100 },
      }),
    );
    expect(res.statusCode).toBe(201);
  });

  it("devuelve 401 sin tenantId y 400 con payload inválido", async () => {
    const unauth = await handler(makeEvent("GET /v1/channels"));
    expect(unauth.statusCode).toBe(401);

    const invalid = await handler(
      makeEvent("POST /v1/channels", {
        tenantId: "t-1",
        body: { name: "", network: "facebook", audienceSize: -5 },
      }),
    );
    expect(invalid.statusCode).toBe(400);
  });

  it("despacha DELETE /v1/channels/{id} y devuelve 204", async () => {
    vi.mocked(service.deleteTenantChannel).mockResolvedValue();
    const res = await handler(
      makeEvent("DELETE /v1/channels/{id}", { tenantId: "t-1", id: "ch-1" }),
    );
    expect(res.statusCode).toBe(204);
    expect(service.deleteTenantChannel).toHaveBeenCalledWith("t-1", "ch-1");
  });
});
