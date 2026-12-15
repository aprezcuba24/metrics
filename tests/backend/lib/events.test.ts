import { describe, expect, it } from "vitest";
import {
  MAX_LANDING_PATH_LENGTH,
  normalizeLandingPath,
} from "../../../backend/src/lib/events.js";

describe("normalizeLandingPath", () => {
  it("conserva pathname y query, y elimina mt y el hash", () => {
    expect(normalizeLandingPath("/producto?id=5&mt=abc#x")).toBe("/producto?id=5");
    expect(normalizeLandingPath("/?mt=abc")).toBe("/");
    expect(normalizeLandingPath("/blog/receta")).toBe("/blog/receta");
  });

  it("rechaza rutas ausentes, sin barra inicial o con dominio", () => {
    expect(normalizeLandingPath(undefined)).toBeUndefined();
    expect(normalizeLandingPath("")).toBeUndefined();
    expect(normalizeLandingPath("producto")).toBeUndefined();
    expect(normalizeLandingPath("//evil.com/x")).toBeUndefined();
    expect(normalizeLandingPath("https://evil.com/x")).toBeUndefined();
  });

  it("trunca rutas largas", () => {
    const result = normalizeLandingPath(`/${"a".repeat(500)}`);
    expect(result).toHaveLength(MAX_LANDING_PATH_LENGTH);
  });
});
