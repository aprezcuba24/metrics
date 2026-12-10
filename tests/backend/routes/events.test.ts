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
});
