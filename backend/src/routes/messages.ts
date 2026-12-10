import { Hono } from "hono";
import { parseBody } from "../lib/http.js";
import { listMessageLinks } from "../services/links.js";
import {
  createTenantMessage,
  deleteTenantMessage,
  getTenantMessage,
  listTenantMessages,
  updateTenantMessage,
} from "../services/messages.js";
import { createMessageSchema, updateMessageSchema } from "../types/message.js";

export const messagesRoutes = new Hono<{ Variables: { tenantId: string } }>();

messagesRoutes.get("/", async (c) => {
  const tenantId = c.get("tenantId");
  return c.json({ items: await listTenantMessages(tenantId) });
});

messagesRoutes.post("/", async (c) => {
  const tenantId = c.get("tenantId");
  const input = parseBody(await c.req.text(), createMessageSchema);
  return c.json(await createTenantMessage(tenantId, input), 201);
});

messagesRoutes.get("/:id/links", async (c) => {
  const tenantId = c.get("tenantId");
  return c.json({ items: await listMessageLinks(tenantId, c.req.param("id")) });
});

messagesRoutes.get("/:id", async (c) => {
  const tenantId = c.get("tenantId");
  return c.json(await getTenantMessage(tenantId, c.req.param("id")));
});

messagesRoutes.put("/:id", async (c) => {
  const tenantId = c.get("tenantId");
  const input = parseBody(await c.req.text(), updateMessageSchema);
  return c.json(await updateTenantMessage(tenantId, c.req.param("id"), input));
});

messagesRoutes.delete("/:id", async (c) => {
  const tenantId = c.get("tenantId");
  await deleteTenantMessage(tenantId, c.req.param("id"));
  return c.body(null, 204);
});
