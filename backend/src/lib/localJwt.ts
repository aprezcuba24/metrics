export const LOCAL_JWT_ISSUER = "local-issuer";
export const LOCAL_JWT_AUDIENCE = "local-client";

export interface LocalJwtPayload {
  email: string;
  tenantId: string;
  ttlSeconds?: number;
}

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export function signLocalJwt({
  email,
  tenantId,
  ttlSeconds = 86400,
}: LocalJwtPayload): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "none", typ: "JWT" };
  const payload = {
    sub: tenantId,
    iss: LOCAL_JWT_ISSUER,
    aud: LOCAL_JWT_AUDIENCE,
    iat: now,
    exp: now + ttlSeconds,
    email,
    "custom:tenantId": tenantId,
  };

  return `${base64url(header)}.${base64url(payload)}.`;
}
