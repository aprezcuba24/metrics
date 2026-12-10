import { Hono } from "hono";
import { parseBody } from "../lib/http.js";
import {
  createTenantGoal,
  deleteTenantGoal,
  getTenantGoal,
  listTenantGoals,
  updateTenantGoal,
} from "../services/goals.js";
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
