import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler } from "../../../backend/src/handlers/goals.js";
import * as service from "../../../backend/src/services/goals.js";

vi.mock("../../../backend/src/services/goals.js");

function makeEvent(
  routeKey: string,
  opts: { tenantId?: string; body?: unknown; id?: string } = {},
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

describe("goals handler", () => {
  beforeEach(() => vi.clearAllMocks());

  it("despacha GET /v1/goals y POST /v1/goals", async () => {
    vi.mocked(service.listTenantGoals).mockResolvedValue([]);
    const listRes = await handler(makeEvent("GET /v1/goals", { tenantId: "t-1" }));
    expect(listRes.statusCode).toBe(200);
    expect(service.listTenantGoals).toHaveBeenCalledWith("t-1");

    vi.mocked(service.createTenantGoal).mockResolvedValue({
      id: "g-1",
      tenantId: "t-1",
      name: "App",
      type: "app",
      url: "https://miapp.com",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const postRes = await handler(
      makeEvent("POST /v1/goals", {
        tenantId: "t-1",
        body: { name: "App", type: "app", url: "https://miapp.com" },
      }),
    );
    expect(postRes.statusCode).toBe(201);
  });

  it("rechaza URL inválida con 400", async () => {
    const res = await handler(
      makeEvent("POST /v1/goals", {
        tenantId: "t-1",
        body: { name: "App", type: "app", url: "no-es-url" },
      }),
    );
    expect(res.statusCode).toBe(400);
  });
});
