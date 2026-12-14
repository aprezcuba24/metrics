import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTenantId, resolveTenantId } from "../../../backend/src/lib/auth.js";
import { HttpError } from "../../../backend/src/lib/http.js";
import { signLocalJwt } from "../../../backend/src/lib/localJwt.js";
import * as apiKeysService from "../../../backend/src/services/apiKeys.js";

vi.mock("../../../backend/src/services/apiKeys.js", () => ({
  resolveTenantIdByApiKey: vi.fn(),
}));

function makeEvent(claims?: Record<string, string | number | boolean>) {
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

describe("getTenantId", () => {
  it("devuelve custom:tenantId desde los claims del JWT", () => {
    const event = makeEvent({ "custom:tenantId": "tenant-123" });
    expect(getTenantId(event)).toBe("tenant-123");
  });

  it("lanza HttpError 401 si falta custom:tenantId", () => {
    const event = makeEvent({});
    expect(() => getTenantId(event)).toThrowError(HttpError);
    try {
      getTenantId(event);
    } catch (err) {
      expect((err as HttpError).statusCode).toBe(401);
    }
  });
});

describe("resolveTenantId", () => {
  const previousStage = process.env.STAGE;
  const previousPool = process.env.COGNITO_USER_POOL_ID;
  const previousClient = process.env.COGNITO_CLIENT_ID;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STAGE = "local";
    delete process.env.COGNITO_USER_POOL_ID;
    delete process.env.COGNITO_CLIENT_ID;
  });

  afterEach(() => {
    process.env.STAGE = previousStage;
    process.env.COGNITO_USER_POOL_ID = previousPool;
    process.env.COGNITO_CLIENT_ID = previousClient;
  });

  it("resuelve el tenant con x-mt-api-key", async () => {
    vi.mocked(apiKeysService.resolveTenantIdByApiKey).mockResolvedValue("t-api");
    const tenantId = await resolveTenantId({
      event: makeEvent({}),
      path: "/v1/settings",
      apiKeyHeader: "mk_secret",
    });
    expect(tenantId).toBe("t-api");
    expect(apiKeysService.resolveTenantIdByApiKey).toHaveBeenCalledWith(
      "mk_secret",
    );
  });

  it("rechaza x-mt-api-key en /v1/api-keys", async () => {
    await expect(
      resolveTenantId({
        event: makeEvent({ "custom:tenantId": "t-1" }),
        path: "/v1/api-keys",
        apiKeyHeader: "mk_secret",
      }),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("en local lee custom:tenantId del evento", async () => {
    const tenantId = await resolveTenantId({
      event: makeEvent({ "custom:tenantId": "t-event" }),
      path: "/v1/settings",
    });
    expect(tenantId).toBe("t-event");
  });

  it("en local decodifica el Bearer si no hay claims en el evento", async () => {
    const token = signLocalJwt({
      email: "ana@ejemplo.com",
      tenantId: "t-bearer",
    });
    const tenantId = await resolveTenantId({
      event: makeEvent({}),
      path: "/v1/settings",
      authorizationHeader: `Bearer ${token}`,
    });
    expect(tenantId).toBe("t-bearer");
  });

  it("en dev/prod rechaza un JWT sin firma válida", async () => {
    process.env.STAGE = "dev";
    process.env.COGNITO_USER_POOL_ID = "us-east-1_TestPool";
    process.env.COGNITO_CLIENT_ID = "client-test";
    const token = signLocalJwt({
      email: "ana@ejemplo.com",
      tenantId: "t-bad",
    });
    await expect(
      resolveTenantId({
        event: makeEvent({ "custom:tenantId": "t-bad" }),
        path: "/v1/settings",
        authorizationHeader: `Bearer ${token}`,
      }),
    ).rejects.toMatchObject({ statusCode: 401 });
  });
});
