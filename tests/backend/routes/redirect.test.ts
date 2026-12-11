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

  it("usa IP y país de CloudFront solo cuando x-mt-edge coincide con EDGE_SECRET", async () => {
    vi.mocked(redirectService.resolveRedirect).mockResolvedValue(
      "https://chat.whatsapp.com/grupo123",
    );
    const prev = process.env.EDGE_SECRET;
    process.env.EDGE_SECRET = "edge-secret-test";

    try {
      await app.request(
        "/r/AbCd1234",
        {
          method: "GET",
          headers: {
            "user-agent": "Mozilla/5.0 Chrome/120",
            "x-mt-edge": "edge-secret-test",
            "cloudfront-viewer-address": "[2001:db8::5]:44321",
            "cloudfront-viewer-country": "MX",
          },
        },
        {
          event: {
            requestContext: { http: { sourceIp: "203.0.113.9" } },
          } as never,
        },
      );

      expect(redirectService.resolveRedirect).toHaveBeenLastCalledWith(
        "AbCd1234",
        {
          ip: "2001:db8::5",
          userAgent: "Mozilla/5.0 Chrome/120",
          country: "MX",
        },
      );

      await app.request(
        "/r/AbCd1234",
        {
          method: "GET",
          headers: {
            "user-agent": "Mozilla/5.0 Chrome/120",
            "x-mt-edge": "incorrecto",
            "cloudfront-viewer-address": "198.51.100.50:1234",
            "cloudfront-viewer-country": "MX",
          },
        },
        {
          event: {
            requestContext: { http: { sourceIp: "203.0.113.9" } },
          } as never,
        },
      );

      expect(redirectService.resolveRedirect).toHaveBeenLastCalledWith(
        "AbCd1234",
        {
          ip: "203.0.113.9",
          userAgent: "Mozilla/5.0 Chrome/120",
          country: "unknown",
        },
      );
    } finally {
      if (prev === undefined) {
        delete process.env.EDGE_SECRET;
      } else {
        process.env.EDGE_SECRET = prev;
      }
    }
  });
});
