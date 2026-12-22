import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../backend/src/app.js";
import { HttpError } from "../../../backend/src/lib/http.js";
import * as eventsService from "../../../backend/src/services/events.js";

vi.mock("../../../backend/src/services/events.js");

describe("events route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("responde 202 sin requerir JWT de Cognito", async () => {
    vi.mocked(eventsService.ingestEvent).mockResolvedValue({
      accepted: true,
      attributed: true,
    });

    const response = await app.request("/v1/events", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mt-key": "pk_123",
        origin: "https://miapp.com",
      },
      body: JSON.stringify({
        type: "visit",
        code: "abc123",
        visitorId: "v-1",
      }),
    });

    expect(response.status).toBe(202);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(eventsService.ingestEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        publicKey: "pk_123",
        origin: "https://miapp.com",
      }),
      expect.objectContaining({
        type: "visit",
        code: "abc123",
        visitorId: "v-1",
      }),
    );
  });

  it("acepta entry con path y rechaza entry sin path con 400", async () => {
    vi.mocked(eventsService.ingestEvent).mockResolvedValue({
      accepted: true,
      attributed: false,
    });
    const send = (body: unknown) =>
      app.request("/v1/events", {
        method: "POST",
        headers: { "content-type": "application/json", "x-mt-key": "pk_123" },
        body: JSON.stringify(body),
      });

    const ok = await send({ type: "entry", visitorId: "v-1", path: "/blog" });
    expect(ok.status).toBe(202);

    const bad = await send({ type: "entry", visitorId: "v-1" });
    expect(bad.status).toBe(400);
  });

  it("responde el preflight OPTIONS con CORS para el script", async () => {
    const response = await app.request("/v1/events", {
      method: "OPTIONS",
      headers: {
        origin: "https://renierricardo.dev",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type,x-mt-key",
      },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(response.headers.get("Access-Control-Allow-Methods")).toContain(
      "POST",
    );
    expect(
      response.headers.get("Access-Control-Allow-Headers")?.toLowerCase(),
    ).toContain("x-mt-key");
    expect(
      response.headers.get("Access-Control-Allow-Headers")?.toLowerCase(),
    ).toContain("content-type");
    expect(eventsService.ingestEvent).not.toHaveBeenCalled();
  });

  it("acepta event con name y rechaza event sin name con 400", async () => {
    vi.mocked(eventsService.ingestEvent).mockResolvedValue({
      accepted: true,
      attributed: false,
    });
    const send = (body: unknown) =>
      app.request("/v1/events", {
        method: "POST",
        headers: { "content-type": "application/json", "x-mt-key": "pk_123" },
        body: JSON.stringify(body),
      });

    const ok = await send({
      type: "event",
      visitorId: "v-1",
      name: "share",
      item: { id: "sku-1" },
    });
    expect(ok.status).toBe(202);

    const bad = await send({ type: "event", visitorId: "v-1" });
    expect(bad.status).toBe(400);
  });

  it("responde 400 si falta code en una visita", async () => {
    const response = await app.request("/v1/events", {
      method: "POST",
      headers: { "content-type": "application/json", "x-mt-key": "pk_123" },
      body: JSON.stringify({ type: "visit", visitorId: "v-1" }),
    });

    expect(response.status).toBe(400);
  });

  it("propaga errores HTTP del servicio (401/403/404)", async () => {
    vi.mocked(eventsService.ingestEvent).mockRejectedValue(
      new HttpError(403, "Origen no permitido"),
    );

    const response = await app.request("/v1/events", {
      method: "POST",
      headers: { "content-type": "application/json", "x-mt-key": "pk_123" },
      body: JSON.stringify({ type: "conversion", visitorId: "v-1" }),
    });

    expect(response.status).toBe(403);
  });

  it("valida x-mt-edge antes de confiar en cloudfront-viewer-country", async () => {
    vi.mocked(eventsService.ingestEvent).mockResolvedValue({
      accepted: true,
      attributed: true,
    });
    const prev = process.env.EDGE_SECRET;
    process.env.EDGE_SECRET = "edge-secret-test";

    try {
      await app.request("/v1/events", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-mt-key": "pk_123",
          "x-mt-edge": "edge-secret-test",
          "cloudfront-viewer-country": "AR",
        },
        body: JSON.stringify({
          type: "visit",
          code: "abc123",
          visitorId: "v-1",
        }),
      });

      expect(eventsService.ingestEvent).toHaveBeenLastCalledWith(
        expect.objectContaining({ country: "AR" }),
        expect.anything(),
      );

      await app.request("/v1/events", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-mt-key": "pk_123",
          "cloudfront-viewer-country": "AR",
        },
        body: JSON.stringify({
          type: "visit",
          code: "abc123",
          visitorId: "v-1",
        }),
      });

      expect(eventsService.ingestEvent).toHaveBeenLastCalledWith(
        expect.objectContaining({ country: "unknown" }),
        expect.anything(),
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
