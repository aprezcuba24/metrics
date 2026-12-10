import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  conflict,
  HttpError,
  notFound,
  parseBody,
} from "../../../backend/src/lib/http.js";

describe("http helpers", () => {
  it("parses valid JSON body with parseBody()", () => {
    const schema = z.object({ name: z.string().min(1) });
    const parsed = parseBody(JSON.stringify({ name: "Canal" }), schema);
    expect(parsed).toEqual({ name: "Canal" });
  });

  it("throws 400 on missing body, invalid JSON or schema mismatch", () => {
    const schema = z.object({ name: z.string().min(1) });
    expect(() => parseBody(undefined, schema)).toThrow(HttpError);
    expect(() => parseBody("{bad", schema)).toThrow(HttpError);
    expect(() => parseBody(JSON.stringify({ name: "" }), schema)).toThrow(
      HttpError,
    );
  });

  it("builds 404 and 409 errors", () => {
    expect(notFound("No existe").statusCode).toBe(404);
    expect(conflict("En uso").statusCode).toBe(409);
  });
});
