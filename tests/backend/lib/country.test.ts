import { describe, expect, it } from "vitest";
import { parseCountryHeader } from "../../../backend/src/lib/country.js";

describe("parseCountryHeader", () => {
  it("normaliza códigos ISO-2 válidos a mayúsculas", () => {
    expect(parseCountryHeader("es")).toBe("ES");
    expect(parseCountryHeader(" US ")).toBe("US");
  });

  it("devuelve unknown ante ausencia o formato inválido", () => {
    expect(parseCountryHeader(undefined)).toBe("unknown");
    expect(parseCountryHeader("")).toBe("unknown");
    expect(parseCountryHeader("ESP")).toBe("unknown");
    expect(parseCountryHeader("12")).toBe("unknown");
  });
});
