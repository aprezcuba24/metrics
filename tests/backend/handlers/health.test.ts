import type { APIGatewayProxyEventV2, Context } from "aws-lambda";
import { afterEach, describe, expect, it } from "vitest";
import { handler } from "../../../backend/src/handlers/health";

describe("health handler", () => {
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

    const res = await handler(
      {} as APIGatewayProxyEventV2,
      {} as Context,
      () => {},
    );

    expect(res).toMatchObject({
      statusCode: 200,
      headers: { "content-type": "application/json" },
    });

    const body =
      typeof res === "object" && res !== null && "body" in res ? res.body : "";
    expect(JSON.parse(body ?? "")).toEqual({ status: "ok", stage: "dev" });
  });
});
