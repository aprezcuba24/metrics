import { Hono } from "hono";
import type { AppEnv } from "../app.js";
import { resolveEdgeCountry } from "../lib/edge.js";
import { parseBody } from "../lib/http.js";
import { ingestEvent } from "../services/events.js";
import { ingestEventSchema } from "../types/event.js";

export const eventsRoutes = new Hono<AppEnv>();

eventsRoutes.post("/", async (c) => {
  const input = parseBody(await c.req.text(), ingestEventSchema);
  await ingestEvent(
    {
      publicKey: c.req.header("x-mt-key"),
      origin: c.req.header("origin"),
      userAgent: c.req.header("user-agent") ?? "",
      country: resolveEdgeCountry(
        c.req.header("cloudfront-viewer-country"),
        c.req.header("x-mt-edge"),
      ),
    },
    input,
  );
  return c.json({ ok: true }, 202);
});
