import { describe, expect, it, vi } from "vitest";
import { app } from "../../../backend/src/app.js";

vi.mock("@metrics/mcp", () => ({
  handleMcpHttp: vi.fn(async () =>
    Response.json({ ok: true }, { status: 200 }),
  ),
}));

describe("mcp route", () => {
  it("delega POST /mcp al handler HTTP", async () => {
    const { handleMcpHttp } = await import("@metrics/mcp");
    process.env.LINK_BASE_URL = "https://r.vendelo360.app";

    const response = await app.request("/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mt-api-key": "mk_test",
      },
      body: "{}",
    });

    expect(response.status).toBe(200);
    expect(handleMcpHttp).toHaveBeenCalled();
    const [request, apiUrl] = vi.mocked(handleMcpHttp).mock.calls[0]!;
    expect(apiUrl).toBe("https://r.vendelo360.app");
    expect(request).toBeInstanceOf(Request);
  });
});
