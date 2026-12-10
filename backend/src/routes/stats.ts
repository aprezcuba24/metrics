import { Hono } from "hono";
import { HttpError } from "../lib/http.js";
import { getMessageStats, getOverviewStats } from "../services/stats.js";
import { tzQuerySchema } from "../types/stats.js";

export const statsRoutes = new Hono<{ Variables: { tenantId: string } }>();

function parseTz(rawTz: string | undefined): string {
  const parsed = tzQuerySchema.safeParse({ tz: rawTz || undefined });
  if (!parsed.success) {
    throw new HttpError(
      400,
      parsed.error.issues[0]?.message ?? "Zona horaria inválida",
    );
  }
  return parsed.data.tz;
}

statsRoutes.get("/overview", async (c) => {
  const tenantId = c.get("tenantId");
  const tz = parseTz(c.req.query("tz"));
  return c.json(await getOverviewStats(tenantId, tz));
});

statsRoutes.get("/messages/:id", async (c) => {
  const tenantId = c.get("tenantId");
  const tz = parseTz(c.req.query("tz"));
  return c.json(await getMessageStats(tenantId, c.req.param("id"), tz));
});
