import { Hono } from "hono";
import { parseBody } from "../lib/http.js";
import {
  createGoalFunnel,
  listGoalFunnels,
  updateGoalFunnel,
} from "../services/funnels.js";
import {
  createTenantGoal,
  deleteTenantGoal,
  getTenantGoal,
  listTenantGoals,
  updateTenantGoal,
} from "../services/goals.js";
import { createFunnelSchema, updateFunnelSchema } from "../types/funnel.js";
import { createGoalSchema, updateGoalSchema } from "../types/goal.js";

export const goalsRoutes = new Hono<{ Variables: { tenantId: string } }>();

goalsRoutes.get("/", async (c) => {
  const tenantId = c.get("tenantId");
  return c.json({ items: await listTenantGoals(tenantId) });
});

goalsRoutes.post("/", async (c) => {
  const tenantId = c.get("tenantId");
  const input = parseBody(await c.req.text(), createGoalSchema);
  return c.json(await createTenantGoal(tenantId, input), 201);
});

goalsRoutes.get("/:id/funnels", async (c) => {
  const tenantId = c.get("tenantId");
  return c.json({
    items: await listGoalFunnels(tenantId, c.req.param("id")),
  });
});

goalsRoutes.post("/:id/funnels", async (c) => {
  const tenantId = c.get("tenantId");
  const input = parseBody(await c.req.text(), createFunnelSchema);
  return c.json(
    await createGoalFunnel(tenantId, c.req.param("id"), input),
    201,
  );
});

goalsRoutes.put("/:id/funnels/:funnelId", async (c) => {
  const tenantId = c.get("tenantId");
  const input = parseBody(await c.req.text(), updateFunnelSchema);
  return c.json(
    await updateGoalFunnel(
      tenantId,
      c.req.param("id"),
      c.req.param("funnelId"),
      input,
    ),
  );
});

goalsRoutes.get("/:id", async (c) => {
  const tenantId = c.get("tenantId");
  return c.json(await getTenantGoal(tenantId, c.req.param("id")));
});

goalsRoutes.put("/:id", async (c) => {
  const tenantId = c.get("tenantId");
  const input = parseBody(await c.req.text(), updateGoalSchema);
  return c.json(await updateTenantGoal(tenantId, c.req.param("id"), input));
});

goalsRoutes.delete("/:id", async (c) => {
  const tenantId = c.get("tenantId");
  await deleteTenantGoal(tenantId, c.req.param("id"));
  return c.body(null, 204);
});
