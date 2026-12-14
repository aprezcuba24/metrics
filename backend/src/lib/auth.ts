import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import { resolveTenantIdByApiKey } from "../services/apiKeys.js";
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

function tenantIdFromPayload(payload: Record<string, unknown>): string {
  const tenantId = payload["custom:tenantId"];
  if (typeof tenantId !== "string" || tenantId.trim().length === 0) {
    throw new HttpError(401, "Unauthorized");
  }
  return tenantId;
}

function decodeLocalBearer(authorizationHeader: string | undefined): string {
  if (!authorizationHeader?.startsWith("Bearer ")) {
    throw new HttpError(401, "Unauthorized");
  }
  const token = authorizationHeader.slice("Bearer ".length).trim();
  const parts = token.split(".");
  if (parts.length < 2 || !parts[1]) {
    throw new HttpError(401, "Unauthorized");
  }
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8"),
    ) as Record<string, unknown>;
    return tenantIdFromPayload(payload);
  } catch {
    throw new HttpError(401, "Unauthorized");
  }
}

let verifier:
  | ReturnType<typeof CognitoJwtVerifier.create>
  | undefined;

function getVerifier() {
  const userPoolId = process.env.COGNITO_USER_POOL_ID?.trim() ?? "";
  const clientId = process.env.COGNITO_CLIENT_ID?.trim() ?? "";
  if (!userPoolId || !clientId) {
    throw new HttpError(401, "Unauthorized");
  }
  if (!verifier) {
    verifier = CognitoJwtVerifier.create({
      userPoolId,
      tokenUse: "id",
      clientId,
    });
  }
  return verifier;
}

async function tenantIdFromVerifiedJwt(
  authorizationHeader: string | undefined,
): Promise<string> {
  if (!authorizationHeader?.startsWith("Bearer ")) {
    throw new HttpError(401, "Unauthorized");
  }
  const token = authorizationHeader.slice("Bearer ".length).trim();
  try {
    const payload = await getVerifier().verify(token);
    return tenantIdFromPayload(payload as Record<string, unknown>);
  } catch {
    throw new HttpError(401, "Unauthorized");
  }
}

function isLocalStage(): boolean {
  const stage = process.env.STAGE?.trim() ?? "local";
  return stage === "local" || !process.env.COGNITO_USER_POOL_ID?.trim();
}

export interface ResolveTenantInput {
  event: unknown;
  path: string;
  apiKeyHeader?: string;
  authorizationHeader?: string;
}

export async function resolveTenantId({
  event,
  path,
  apiKeyHeader,
  authorizationHeader,
}: ResolveTenantInput): Promise<string> {
  const apiKey = apiKeyHeader?.trim();
  if (apiKey) {
    if (path === "/v1/api-keys" || path.startsWith("/v1/api-keys/")) {
      throw new HttpError(401, "Unauthorized");
    }
    return resolveTenantIdByApiKey(apiKey);
  }

  if (isLocalStage()) {
    try {
      return getTenantId(event);
    } catch {
      return decodeLocalBearer(authorizationHeader);
    }
  }

  return tenantIdFromVerifiedJwt(authorizationHeader);
}
