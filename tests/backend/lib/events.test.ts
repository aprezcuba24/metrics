import { describe, expect, it } from "vitest";
import {
  MAX_LANDING_PATH_LENGTH,
  normalizeLandingPath,
  splitLandingPath,
  utcIso,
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

describe("splitLandingPath", () => {
  it("separa pathname y parámetros decodificados en orden", () => {
    expect(splitLandingPath("/producto?id=5&color=rojo")).toEqual({
      pathname: "/producto",
      params: [
        { key: "id", value: "5" },
        { key: "color", value: "rojo" },
      ],
    });
    expect(splitLandingPath("/buscar?q=caf%C3%A9")).toEqual({
      pathname: "/buscar",
      params: [{ key: "q", value: "café" }],
    });
  });

  it("sin query deja params vacíos", () => {
    expect(splitLandingPath("/blog/receta")).toEqual({
      pathname: "/blog/receta",
      params: [],
    });
  });
});

describe("utcIso", () => {
  it("pasa un ISO con zona a UTC", () => {
    expect(utcIso("2026-12-09T15:30:00.000-05:00")).toBe(
      "2026-12-09T20:30:00.000Z",
    );
  });
});

