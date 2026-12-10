import { Hono } from "hono";
import { getSettings } from "../services/tenants.js";

export const settingsRoutes = new Hono<{ Variables: { tenantId: string } }>();

settingsRoutes.get("/", async (c) => {
  const tenantId = c.get("tenantId");
  const settings = await getSettings(tenantId);
  return c.json(settings);
});
