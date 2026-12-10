import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { HttpError, ok, withErrors } from "../lib/http.js";
import { signLocalJwt } from "../lib/localJwt.js";
import { getOrCreateLocalTenant } from "../services/tenants.js";

interface LocalAuthBody {
  email?: string;
}

function parseEmail(rawBody?: string): string {
  if (!rawBody) {
    throw new HttpError(400, "Email is required");
  }

  let parsed: LocalAuthBody;
  try {
    parsed = JSON.parse(rawBody) as LocalAuthBody;
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }

  const email = parsed.email?.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new HttpError(400, "Valid email is required");
  }

  return email;
}

export const handler = withErrors<APIGatewayProxyEventV2>(async (event) => {
  const email = parseEmail(event.body);
  const tenant = await getOrCreateLocalTenant(email);
  const idToken = signLocalJwt({ email, tenantId: tenant.tenantId });

  return ok({
    idToken,
    email,
    tenantId: tenant.tenantId,
  });
});
