import { describe, expect, it } from "vitest";

const API_URL = process.env.API_URL || "http://localhost:3000";

describe("GET /health (serverless-offline)", () => {
  it("returns 200 with status ok and stage local", async () => {
    const response = await fetch(`${API_URL}/health`);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ status: "ok", stage: "local" });
  });
});
