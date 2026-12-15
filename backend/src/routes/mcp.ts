import { Hono } from "hono";
import { handleMcpHttp } from "@metrics/mcp";

export const mcpRoutes = new Hono();

function publicApiUrl(): string {
  return (process.env.LINK_BASE_URL ?? "").trim().replace(/\/+$/, "");
}

mcpRoutes.all("/", async (c) => {
  return handleMcpHttp(c.req.raw, publicApiUrl());
});

mcpRoutes.all("/*", async (c) => {
  return handleMcpHttp(c.req.raw, publicApiUrl());
});
