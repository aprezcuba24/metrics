import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  conflict,
  error,
  HttpError,
  notFound,
  ok,
  parseBody,
  requirePathParam,
} from "../../../backend/src/lib/http";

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

  it("parses valid JSON body with parseBody()", () => {
    const schema = z.object({ name: z.string().min(1) });
    const parsed = parseBody({ body: JSON.stringify({ name: "Canal" }) }, schema);
    expect(parsed).toEqual({ name: "Canal" });
  });

  it("throws 400 on missing body, invalid JSON or schema mismatch", () => {
    const schema = z.object({ name: z.string().min(1) });
    expect(() => parseBody({ body: undefined }, schema)).toThrow(HttpError);
    expect(() => parseBody({ body: "{bad" }, schema)).toThrow(HttpError);
    expect(() => parseBody({ body: JSON.stringify({ name: "" }) }, schema)).toThrow(
      HttpError,
    );
  });

  it("builds 404 and 409 errors and validates path params", () => {
    expect(notFound("No existe").statusCode).toBe(404);
    expect(conflict("En uso").statusCode).toBe(409);
    expect(requirePathParam({ pathParameters: { id: "123" } }, "id")).toBe("123");
    expect(() => requirePathParam({ pathParameters: {} }, "id")).toThrow(HttpError);
  });
});
