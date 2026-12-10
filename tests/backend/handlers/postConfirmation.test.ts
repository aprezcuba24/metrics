import type { PostConfirmationTriggerEvent } from "aws-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler } from "../../../backend/src/handlers/postConfirmation.js";
import * as cognitoService from "../../../backend/src/services/cognito.js";
import * as tenantsService from "../../../backend/src/services/tenants.js";

vi.mock("../../../backend/src/services/tenants.js");
vi.mock("../../../backend/src/services/cognito.js");

function makeEvent(
  overrides: Partial<PostConfirmationTriggerEvent> = {},
): PostConfirmationTriggerEvent {
  return {
    version: "1",
    region: "us-east-1",
    userPoolId: "us-east-1_test",
    userName: "user-1",
    triggerSource: "PostConfirmation_ConfirmSignUp",
    callerContext: { awsSdkVersion: "1", clientId: "client-1" },
    request: {
      userAttributes: {
        email: "ana@ejemplo.com",
      },
    },
    response: {},
    ...overrides,
  };
}

describe("postConfirmation handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("crea el tenant y asigna custom:tenantId en ConfirmSignUp", async () => {
    vi.mocked(tenantsService.createTenant).mockResolvedValue({
      tenantId: "t-1",
      name: "ana",
      ownerEmail: "ana@ejemplo.com",
      salt: "s",
      publicKey: "pk_1",
      allowedOrigins: [],
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    vi.mocked(cognitoService.setTenantAttribute).mockResolvedValue();

    const event = makeEvent();
    const result = await handler(event);

    expect(result).toBe(event);
    expect(tenantsService.createTenant).toHaveBeenCalledWith({
      email: "ana@ejemplo.com",
    });
    expect(cognitoService.setTenantAttribute).toHaveBeenCalledWith(
      "us-east-1_test",
      "user-1",
      "t-1",
    );
  });

  it("es idempotente si el usuario ya tiene custom:tenantId", async () => {
    const event = makeEvent({
      request: {
        userAttributes: {
          email: "ana@ejemplo.com",
          "custom:tenantId": "t-existente",
        },
      },
    });

    await handler(event);

    expect(tenantsService.createTenant).not.toHaveBeenCalled();
    expect(cognitoService.setTenantAttribute).not.toHaveBeenCalled();
  });

  it("ignora otros triggerSource como ConfirmForgotPassword", async () => {
    const event = makeEvent({
      triggerSource: "PostConfirmation_ConfirmForgotPassword",
    });

    await handler(event);

    expect(tenantsService.createTenant).not.toHaveBeenCalled();
    expect(cognitoService.setTenantAttribute).not.toHaveBeenCalled();
  });
});
