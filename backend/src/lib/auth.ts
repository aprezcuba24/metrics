import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { HttpError } from "./http.js";

export function getTenantId(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): string {
  const claims = event.requestContext?.authorizer?.jwt?.claims;
  const tenantId = claims?.["custom:tenantId"];

  if (typeof tenantId !== "string" || tenantId.trim().length === 0) {
    throw new HttpError(401, "Unauthorized");
  }

  return tenantId;
}
