export interface McpConfig {
  apiUrl: string;
  apiKey: string;
}

export function loadConfig(
  env: NodeJS.ProcessEnv = process.env,
): McpConfig {
  const apiUrl = env.METRICS_API_URL?.trim().replace(/\/+$/, "") ?? "";
  const apiKey = env.METRICS_API_KEY?.trim() ?? "";

  if (!apiUrl) {
    throw new Error("METRICS_API_URL es obligatoria");
  }
  if (!apiKey) {
    throw new Error("METRICS_API_KEY es obligatoria");
  }
  if (!apiKey.startsWith("mk_")) {
    throw new Error("METRICS_API_KEY debe empezar por mk_");
  }

  return { apiUrl, apiKey };
}
