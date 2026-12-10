import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { HttpError } from "./http.js";

export function getTenantId(event: unknown): string {
  const claims = (event as APIGatewayProxyEventV2WithJWTAuthorizer | undefined)
    ?.requestContext?.authorizer?.jwt?.claims;
  const tenantId = claims?.["custom:tenantId"];

  if (typeof tenantId !== "string" || tenantId.trim().length === 0) {
    throw new HttpError(401, "Unauthorized");
  }

  return tenantId;
}
