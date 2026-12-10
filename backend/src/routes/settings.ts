import { Hono } from "hono";
import { parseBody } from "../lib/http.js";
import { getSettings, updateSettings } from "../services/tenants.js";
import { updateSettingsSchema } from "../types/tenant.js";

export const settingsRoutes = new Hono<{ Variables: { tenantId: string } }>();

settingsRoutes.get("/", async (c) => {
  const tenantId = c.get("tenantId");
  const settings = await getSettings(tenantId);
  return c.json(settings);
});

settingsRoutes.put("/", async (c) => {
  const tenantId = c.get("tenantId");
  const input = parseBody(await c.req.text(), updateSettingsSchema);
  const settings = await updateSettings(tenantId, input);
  return c.json(settings);
});
