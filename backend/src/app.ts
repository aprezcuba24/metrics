import { Hono } from "hono";
import type { LambdaEvent } from "@hono/aws-lambda";
import { cors } from "hono/cors";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { resolveTenantId } from "./lib/auth.js";
import { HttpError } from "./lib/http.js";
import { apiKeysRoutes } from "./routes/apiKeys.js";
import { channelsRoutes } from "./routes/channels.js";
import { eventsRoutes } from "./routes/events.js";
import { goalsRoutes } from "./routes/goals.js";
import { healthRoutes } from "./routes/health.js";
import { localAuthRoutes } from "./routes/localAuth.js";
import { mcpRoutes } from "./routes/mcp.js";
import { messagesRoutes } from "./routes/messages.js";
import { redirectRoutes } from "./routes/redirect.js";
import { settingsRoutes } from "./routes/settings.js";
import { statsRoutes } from "./routes/stats.js";

export type AppEnv = {
  Bindings: { event?: LambdaEvent };
  Variables: { tenantId: string };
};

export const app = new Hono<AppEnv>();

app.onError((err, c) => {
  if (err instanceof HttpError) {
    return c.json({ error: err.message }, err.statusCode as ContentfulStatusCode);
  }
  console.error("Unhandled error", err);
  return c.json({ error: "Internal server error" }, 500);
});

app.notFound((c) => c.json({ error: "Ruta no encontrada" }, 404));

app.route("/health", healthRoutes);
app.route("/r", redirectRoutes);
app.route("/mcp", mcpRoutes);

if (process.env.STAGE === "local") {
  app.route("/local/auth", localAuthRoutes);
}

app.use(
  "/v1/events",
  cors({
    origin: "*",
    allowMethods: ["POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "x-mt-key"],
  }),
);
app.route("/v1/events", eventsRoutes);

app.use("/v1/*", async (c, next) => {
  if (c.req.path === "/v1/events") {
    await next();
    return;
  }
  const tenantId = await resolveTenantId({
    event: c.env?.event,
    path: c.req.path,
    apiKeyHeader: c.req.header("x-mt-api-key") ?? undefined,
    authorizationHeader: c.req.header("authorization") ?? undefined,
  });
  c.set("tenantId", tenantId);
  await next();
});

app.route("/v1/settings", settingsRoutes);
app.route("/v1/api-keys", apiKeysRoutes);
app.route("/v1/channels", channelsRoutes);
app.route("/v1/goals", goalsRoutes);
app.route("/v1/messages", messagesRoutes);
app.route("/v1/stats", statsRoutes);
