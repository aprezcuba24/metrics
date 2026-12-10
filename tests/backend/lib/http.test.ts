import { describe, expect, it } from "vitest";
import { error, ok } from "../../../backend/src/lib/http";

describe("http helpers", () => {
  it("builds a 200 JSON response with ok()", () => {
    const res = ok({ status: "ok" });
    expect(res.statusCode).toBe(200);
    expect(res.headers).toEqual({ "content-type": "application/json" });
    expect(JSON.parse(res.body ?? "")).toEqual({ status: "ok" });
  });

  it("allows custom status code in ok()", () => {
    const res = ok({ id: "1" }, 201);
    expect(res.statusCode).toBe(201);
  });

  it("builds an error JSON response with error()", () => {
    const res = error(400, "invalid payload");
    expect(res.statusCode).toBe(400);
    expect(res.headers).toEqual({ "content-type": "application/json" });
    expect(JSON.parse(res.body ?? "")).toEqual({ error: "invalid payload" });
  });
});
