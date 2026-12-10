import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { getTenantId } from "../lib/auth.js";
import {
  HttpError,
  noContent,
  ok,
  parseBody,
  requirePathParam,
  withErrors,
} from "../lib/http.js";
import {
  createTenantGoal,
  deleteTenantGoal,
  getTenantGoal,
  listTenantGoals,
  updateTenantGoal,
} from "../services/goals.js";
import { createGoalSchema, updateGoalSchema } from "../types/goal.js";

export const handler = withErrors<APIGatewayProxyEventV2WithJWTAuthorizer>(
  async (event) => {
    const tenantId = getTenantId(event);

    switch (event.routeKey) {
      case "GET /v1/goals":
        return ok({ items: await listTenantGoals(tenantId) });
      case "POST /v1/goals": {
        const input = parseBody(event, createGoalSchema);
        return ok(await createTenantGoal(tenantId, input), 201);
      }
      case "GET /v1/goals/{id}":
        return ok(await getTenantGoal(tenantId, requirePathParam(event, "id")));
      case "PUT /v1/goals/{id}": {
        const input = parseBody(event, updateGoalSchema);
        return ok(
          await updateTenantGoal(tenantId, requirePathParam(event, "id"), input),
        );
      }
      case "DELETE /v1/goals/{id}":
        await deleteTenantGoal(tenantId, requirePathParam(event, "id"));
        return noContent();
      default:
        throw new HttpError(404, "Ruta no encontrada");
    }
  },
);
