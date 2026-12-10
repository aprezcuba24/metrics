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
  createTenantChannel,
  deleteTenantChannel,
  getTenantChannel,
  listTenantChannels,
  updateTenantChannel,
} from "../services/channels.js";
import {
  createChannelSchema,
  updateChannelSchema,
} from "../types/channel.js";

export const handler = withErrors<APIGatewayProxyEventV2WithJWTAuthorizer>(
  async (event) => {
    const tenantId = getTenantId(event);

    switch (event.routeKey) {
      case "GET /v1/channels":
        return ok({ items: await listTenantChannels(tenantId) });
      case "POST /v1/channels": {
        const input = parseBody(event, createChannelSchema);
        return ok(await createTenantChannel(tenantId, input), 201);
      }
      case "GET /v1/channels/{id}":
        return ok(await getTenantChannel(tenantId, requirePathParam(event, "id")));
      case "PUT /v1/channels/{id}": {
        const input = parseBody(event, updateChannelSchema);
        return ok(
          await updateTenantChannel(tenantId, requirePathParam(event, "id"), input),
        );
      }
      case "DELETE /v1/channels/{id}":
        await deleteTenantChannel(tenantId, requirePathParam(event, "id"));
        return noContent();
      default:
        throw new HttpError(404, "Ruta no encontrada");
    }
  },
);
