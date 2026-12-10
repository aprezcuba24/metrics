import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../backend/src/app.js";
import { notFound } from "../../../backend/src/lib/http.js";
import * as redirectService from "../../../backend/src/services/redirect.js";

vi.mock("../../../backend/src/services/redirect.js");

describe("redirect routes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("responde 302 con Location y Cache-Control: no-store sin requerir JWT", async () => {
    vi.mocked(redirectService.resolveRedirect).mockResolvedValue(
      "https://chat.whatsapp.com/grupo123",
    );

    const res = await app.request(
      "/r/AbCd1234",
      {
        method: "GET",
        headers: { "user-agent": "Mozilla/5.0 Chrome/120" },
      },
      {
        event: {
          requestContext: { http: { sourceIp: "203.0.113.9" } },
        } as never,
      },
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(
      "https://chat.whatsapp.com/grupo123",
    );
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(redirectService.resolveRedirect).toHaveBeenCalledWith("AbCd1234", {
      ip: "203.0.113.9",
      userAgent: "Mozilla/5.0 Chrome/120",
      country: "unknown",
    });
  });

  it("responde 404 cuando el servicio lanza notFound", async () => {
    vi.mocked(redirectService.resolveRedirect).mockRejectedValue(
      notFound("Enlace no encontrado"),
    );

    const res = await app.request("/r/noexiste");
    expect(res.status).toBe(404);
  });
});
