import { describe, expect, it } from "vitest";
import { loadConfig } from "../../mcp/src/config.js";

describe("mcp loadConfig", () => {
  it("exige METRICS_API_URL y METRICS_API_KEY", () => {
    expect(() => loadConfig({})).toThrow(/METRICS_API_URL/);
    expect(() =>
      loadConfig({ METRICS_API_URL: "https://r.vendelo360.app" }),
    ).toThrow(/METRICS_API_KEY/);
  });

  it("normaliza la URL y valida el prefijo mk_", () => {
    const config = loadConfig({
      METRICS_API_URL: "https://r.vendelo360.app/",
      METRICS_API_KEY: "mk_abc123",
    });
    expect(config).toEqual({
      apiUrl: "https://r.vendelo360.app",
      apiKey: "mk_abc123",
    });
  });
});
