import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../backend/src/app.js";
import * as service from "../../../backend/src/services/goals.js";

vi.mock("../../../backend/src/services/goals.js");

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

describe("goals routes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("despacha GET /v1/goals y POST /v1/goals", async () => {
    vi.mocked(service.listTenantGoals).mockResolvedValue([]);
    const listRes = await app.request("/v1/goals", undefined, makeEnv("t-1"));
    expect(listRes.status).toBe(200);
    expect(service.listTenantGoals).toHaveBeenCalledWith("t-1");

    vi.mocked(service.createTenantGoal).mockResolvedValue({
      id: "g-1",
      tenantId: "t-1",
      name: "App",
      type: "app",
      url: "https://miapp.com",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const postRes = await app.request(
      "/v1/goals",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "App", type: "app", url: "https://miapp.com" }),
      },
      makeEnv("t-1"),
    );
    expect(postRes.status).toBe(201);
  });

  it("rechaza URL inválida con 400", async () => {
    const res = await app.request(
      "/v1/goals",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "App", type: "app", url: "no-es-url" }),
      },
      makeEnv("t-1"),
    );
    expect(res.status).toBe(400);
  });
});
