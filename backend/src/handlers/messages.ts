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
  createTenantMessage,
  deleteTenantMessage,
  getTenantMessage,
  listTenantMessages,
  updateTenantMessage,
} from "../services/messages.js";
import {
  createMessageSchema,
  updateMessageSchema,
} from "../types/message.js";

export const handler = withErrors<APIGatewayProxyEventV2WithJWTAuthorizer>(
  async (event) => {
    const tenantId = getTenantId(event);

    switch (event.routeKey) {
      case "GET /v1/messages":
        return ok({ items: await listTenantMessages(tenantId) });
      case "POST /v1/messages": {
        const input = parseBody(event, createMessageSchema);
        return ok(await createTenantMessage(tenantId, input), 201);
      }
      case "GET /v1/messages/{id}":
        return ok(
          await getTenantMessage(tenantId, requirePathParam(event, "id")),
        );
      case "PUT /v1/messages/{id}": {
        const input = parseBody(event, updateMessageSchema);
        return ok(
          await updateTenantMessage(
            tenantId,
            requirePathParam(event, "id"),
            input,
          ),
        );
      }
      case "DELETE /v1/messages/{id}":
        await deleteTenantMessage(tenantId, requirePathParam(event, "id"));
        return noContent();
      default:
        throw new HttpError(404, "Ruta no encontrada");
    }
  },
);
