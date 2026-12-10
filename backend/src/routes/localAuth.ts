import { Hono } from "hono";
import { HttpError } from "../lib/http.js";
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

export const localAuthRoutes = new Hono();

localAuthRoutes.post("/", async (c) => {
  const email = parseEmail(await c.req.text());
  const tenant = await getOrCreateLocalTenant(email);
  const idToken = signLocalJwt({ email, tenantId: tenant.tenantId });

  return c.json({
    idToken,
    email,
    tenantId: tenant.tenantId,
  });
});
