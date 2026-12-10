import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler } from "../../../backend/src/handlers/messages.js";
import * as service from "../../../backend/src/services/messages.js";

vi.mock("../../../backend/src/services/messages.js");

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

describe("messages handler", () => {
  beforeEach(() => vi.clearAllMocks());

  it("despacha POST /v1/messages y devuelve 201", async () => {
    vi.mocked(service.createTenantMessage).mockResolvedValue({
      id: "m-1",
      tenantId: "t-1",
      title: "Hola",
      text: "Texto",
      publishedAt: null,
      channelIds: ["ch-1"],
      goalIds: ["g-1"],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const res = await handler(
      makeEvent("POST /v1/messages", {
        tenantId: "t-1",
        body: {
          title: "Hola",
          text: "Texto",
          channelIds: ["ch-1"],
          goalIds: ["g-1"],
        },
      }),
    );
    expect(res.statusCode).toBe(201);
    expect(service.createTenantMessage).toHaveBeenCalledWith("t-1", {
      title: "Hola",
      text: "Texto",
      channelIds: ["ch-1"],
      goalIds: ["g-1"],
    });
  });

  it("rechaza mensaje sin canales o sin objetivos con 400", async () => {
    const res = await handler(
      makeEvent("POST /v1/messages", {
        tenantId: "t-1",
        body: { title: "Hola", text: "Texto", channelIds: [], goalIds: ["g-1"] },
      }),
    );
    expect(res.statusCode).toBe(400);
  });
});
