import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { getTenantId } from "../lib/auth.js";
import { ok, withErrors } from "../lib/http.js";
import { getSettings } from "../services/tenants.js";

export const handler = withErrors<APIGatewayProxyEventV2WithJWTAuthorizer>(
  async (event) => {
    const tenantId = getTenantId(event);
    const settings = await getSettings(tenantId);
    return ok(settings);
  },
);
