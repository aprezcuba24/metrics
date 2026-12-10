import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler } from "../../../backend/src/handlers/settings.js";
import * as tenantsService from "../../../backend/src/services/tenants.js";

vi.mock("../../../backend/src/services/tenants.js");

function makeEvent(claims?: Record<string, string>) {
  return {
    requestContext: {
      authorizer: {
        jwt: {
          claims: claims ?? {},
          scopes: [],
        },
      },
    },
  } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
}

describe("settings handler", () => {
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

    const response = await handler(makeEvent({ "custom:tenantId": "t-1" }));

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body as string)).toMatchObject({
      tenantId: "t-1",
      publicKey: "pk_123",
    });
  });

  it("devuelve 401 si no hay custom:tenantId en el JWT", async () => {
    const response = await handler(makeEvent({}));
    expect(response.statusCode).toBe(401);
  });
});
