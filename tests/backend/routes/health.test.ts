import { afterEach, describe, expect, it } from "vitest";
import { app } from "../../../backend/src/app.js";

describe("health route", () => {
  const originalStage = process.env.STAGE;

  afterEach(() => {
    if (originalStage === undefined) {
      delete process.env.STAGE;
    } else {
      process.env.STAGE = originalStage;
    }
  });

  it("returns status ok and current stage", async () => {
    process.env.STAGE = "dev";

    const res = await app.request("/health");

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(await res.json()).toEqual({ status: "ok", stage: "dev" });
  });
});
