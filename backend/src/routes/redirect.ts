import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { Hono } from "hono";
import type { AppEnv } from "../app.js";
import { parseCountryHeader } from "../lib/country.js";
import { resolveRedirect } from "../services/redirect.js";

export const redirectRoutes = new Hono<AppEnv>();

function getSourceIp(event: unknown, forwardedFor?: string): string {
  const sourceIp = (event as APIGatewayProxyEventV2 | undefined)?.requestContext
    ?.http?.sourceIp;
  if (typeof sourceIp === "string" && sourceIp.length > 0) {
    return sourceIp;
  }
  return forwardedFor?.split(",")[0]?.trim() ?? "";
}

redirectRoutes.get("/:code", async (c) => {
  const code = c.req.param("code");
  const ip = getSourceIp(c.env?.event, c.req.header("x-forwarded-for"));
  const userAgent = c.req.header("user-agent") ?? "";
  const country = parseCountryHeader(c.req.header("cloudfront-viewer-country"));
  const targetUrl = await resolveRedirect(code, { ip, userAgent, country });

  c.header("Cache-Control", "no-store");
  return c.redirect(targetUrl, 302);
});
