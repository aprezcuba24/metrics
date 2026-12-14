import { Hono } from "hono";
import { parseBody } from "../lib/http.js";
import {
  createTenantApiKey,
  listTenantApiKeys,
  revokeTenantApiKey,
} from "../services/apiKeys.js";
import { createApiKeySchema } from "../types/apiKey.js";

export const apiKeysRoutes = new Hono<{ Variables: { tenantId: string } }>();

apiKeysRoutes.get("/", async (c) => {
  const tenantId = c.get("tenantId");
  return c.json({ items: await listTenantApiKeys(tenantId) });
});

apiKeysRoutes.post("/", async (c) => {
  const tenantId = c.get("tenantId");
  const input = parseBody(await c.req.text(), createApiKeySchema);
  return c.json(await createTenantApiKey(tenantId, input), 201);
});

apiKeysRoutes.delete("/:id", async (c) => {
  const tenantId = c.get("tenantId");
  await revokeTenantApiKey(tenantId, c.req.param("id"));
  return c.body(null, 204);
});
