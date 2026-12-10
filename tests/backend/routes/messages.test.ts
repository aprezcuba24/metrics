import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../backend/src/app.js";
import * as service from "../../../backend/src/services/messages.js";

vi.mock("../../../backend/src/services/messages.js");

function makeEnv(tenantId?: string) {
  return {
    event: {
      requestContext: {
        authorizer: {
          jwt: {
            claims: tenantId ? { "custom:tenantId": tenantId } : {},
            scopes: [],
          },
        },
      },
    },
  };
}

describe("messages routes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("despacha POST /v1/messages y devuelve 201", async () => {
    vi.mocked(service.createTenantMessage).mockResolvedValue({
      id: "m-1",
      tenantId: "t-1",
      title: "Hola",
      text: "Texto",
      publishedAt: null,
      channelIds: ["ch-1"],
      goalIds: ["g-1"],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const res = await app.request(
      "/v1/messages",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "Hola",
          text: "Texto",
          channelIds: ["ch-1"],
          goalIds: ["g-1"],
        }),
      },
      makeEnv("t-1"),
    );
    expect(res.status).toBe(201);
    expect(service.createTenantMessage).toHaveBeenCalledWith("t-1", {
      title: "Hola",
      text: "Texto",
      channelIds: ["ch-1"],
      goalIds: ["g-1"],
    });
  });

  it("rechaza mensaje sin canales o sin objetivos con 400", async () => {
    const res = await app.request(
      "/v1/messages",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "Hola",
          text: "Texto",
          channelIds: [],
          goalIds: ["g-1"],
        }),
      },
      makeEnv("t-1"),
    );
    expect(res.status).toBe(400);
  });
});
