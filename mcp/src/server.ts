import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { MetricsApiClient } from "./client.js";
import { registerConfigTools } from "./tools/register.js";

export function createServer(client: MetricsApiClient): McpServer {
  const server = new McpServer({
    name: "metrics",
    version: "0.1.0",
  });

  registerConfigTools(server as never, client);

  return server;
}
