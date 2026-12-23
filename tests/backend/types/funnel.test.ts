import { describe, expect, it } from "vitest";
import {
  createFunnelSchema,
  saleFunnelTemplate,
  updateFunnelSchema,
} from "../../../backend/src/types/funnel.js";

describe("createFunnelSchema", () => {
  it("acepta pasos válidos y aplica el plazo por defecto", () => {
    const parsed = createFunnelSchema.parse({
      name: "Registro",
      steps: ["view_item", "sign_up"],
    });
    expect(parsed.windowDays).toBe(7);
    expect(parsed.steps).toEqual(["view_item", "sign_up"]);
  });

  it("rechaza pasos repetidos, fuera de rango o un plazo distinto de 1, 7 o 30", () => {
    expect(
      createFunnelSchema.safeParse({
        name: "Corto",
        steps: ["view_item"],
      }).success,
    ).toBe(false);
    expect(
      createFunnelSchema.safeParse({
        name: "Largo",
        steps: ["a", "b", "c", "d", "e", "f", "g", "h", "i"],
      }).success,
    ).toBe(false);
    expect(
      createFunnelSchema.safeParse({
        name: "Repetido",
        steps: ["view_item", "view_item"],
      }).success,
    ).toBe(false);
    expect(
      createFunnelSchema.safeParse({
        name: "Plazo",
        steps: ["a", "b"],
        windowDays: 14,
      }).success,
    ).toBe(false);
  });
});

describe("updateFunnelSchema", () => {
  it("exige active", () => {
    expect(
      updateFunnelSchema.safeParse({
        name: "Venta",
        steps: ["view_item", "purchase"],
        windowDays: 7,
      }).success,
    ).toBe(false);
  });
});

describe("saleFunnelTemplate", () => {
  it("define la plantilla de venta activa en versión 1", () => {
    const funnel = saleFunnelTemplate(
      "t-1",
      "g-1",
      "2026-01-01T00:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
    );
    expect(funnel.id).toBe("sale");
    expect(funnel.active).toBe(true);
    expect(funnel.version).toBe(1);
    expect(funnel.windowDays).toBe(7);
    expect(funnel.steps).toEqual([
      "view_item",
      "add_to_cart",
      "begin_checkout",
      "purchase",
    ]);
  });
});
