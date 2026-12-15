import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { MetricsApiClient } from "./client.js";
import { createServer } from "./server.js";

function unauthorized(): Response {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

/**
 * Streamable HTTP sin sesión, con respuesta JSON.
 * Autentica con x-mt-api-key y usa apiUrl como base de /v1.
 */
export async function handleMcpHttp(
  request: Request,
  apiUrl: string,
): Promise<Response> {
  const apiKey = request.headers.get("x-mt-api-key")?.trim() ?? "";
  if (!apiKey.startsWith("mk_") || apiKey.length < 12) {
    return unauthorized();
  }

  const baseUrl = apiUrl.trim().replace(/\/+$/, "");
  if (!baseUrl) {
    return Response.json(
      { error: "LINK_BASE_URL no configurada" },
      { status: 500 },
    );
  }

  const client = new MetricsApiClient({ apiUrl: baseUrl, apiKey });
  const server = createServer(client);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await transport.close().catch(() => undefined);
    await server.close().catch(() => undefined);
  }
}
