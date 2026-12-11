import { Hono } from "hono";
import type { AppEnv } from "../app.js";
import { resolveClientIp, resolveEdgeCountry } from "../lib/edge.js";
import { resolveRedirect } from "../services/redirect.js";

export const redirectRoutes = new Hono<AppEnv>();

redirectRoutes.get("/:code", async (c) => {
  const code = c.req.param("code");
  const edgeHeader = c.req.header("x-mt-edge");
  const ip = resolveClientIp({
    event: c.env?.event,
    viewerAddress: c.req.header("cloudfront-viewer-address"),
    forwardedFor: c.req.header("x-forwarded-for"),
    edgeHeader,
  });
  const userAgent = c.req.header("user-agent") ?? "";
  const country = resolveEdgeCountry(
    c.req.header("cloudfront-viewer-country"),
    edgeHeader,
  );
  const targetUrl = await resolveRedirect(code, { ip, userAgent, country });

  c.header("Cache-Control", "no-store");
  return c.redirect(targetUrl, 302);
});
