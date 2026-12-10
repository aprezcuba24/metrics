import { Hono } from "hono";
import { parseBody } from "../lib/http.js";
import {
  createTenantChannel,
  deleteTenantChannel,
  getTenantChannel,
  listTenantChannels,
  updateTenantChannel,
} from "../services/channels.js";
import { createChannelSchema, updateChannelSchema } from "../types/channel.js";

export const channelsRoutes = new Hono<{ Variables: { tenantId: string } }>();

channelsRoutes.get("/", async (c) => {
  const tenantId = c.get("tenantId");
  return c.json({ items: await listTenantChannels(tenantId) });
});

channelsRoutes.post("/", async (c) => {
  const tenantId = c.get("tenantId");
  const input = parseBody(await c.req.text(), createChannelSchema);
  return c.json(await createTenantChannel(tenantId, input), 201);
});

channelsRoutes.get("/:id", async (c) => {
  const tenantId = c.get("tenantId");
  return c.json(await getTenantChannel(tenantId, c.req.param("id")));
});

channelsRoutes.put("/:id", async (c) => {
  const tenantId = c.get("tenantId");
  const input = parseBody(await c.req.text(), updateChannelSchema);
  return c.json(await updateTenantChannel(tenantId, c.req.param("id"), input));
});

channelsRoutes.delete("/:id", async (c) => {
  const tenantId = c.get("tenantId");
  await deleteTenantChannel(tenantId, c.req.param("id"));
  return c.body(null, 204);
});
