import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { describe, expect, it } from "vitest";
import { getTenantId } from "../../../backend/src/lib/auth.js";
import { HttpError } from "../../../backend/src/lib/http.js";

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
