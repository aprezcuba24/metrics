import { describe, expect, it } from "vitest";
import { ingestEventSchema } from "../../../backend/src/types/event.js";

describe("ingestEventSchema", () => {
  it("exige name en un evento de objetivo y acepta item, method y orderId", () => {
    const missing = ingestEventSchema.safeParse({
      type: "event",
      visitorId: "v-1",
    });
    expect(missing.success).toBe(false);

    const ok = ingestEventSchema.safeParse({
      type: "event",
      visitorId: "v-1",
      name: "share",
      item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" },
      method: "whatsapp",
      orderId: "ord-1",
    });
    expect(ok.success).toBe(true);
  });

  it("acepta los campos nuevos en una conversión sin exigir name", () => {
    const ok = ingestEventSchema.safeParse({
      type: "conversion",
      visitorId: "v-1",
      value: 10,
      item: { id: "sku-1" },
      method: "card",
      orderId: "ord-2",
      site: "g-1",
    });
    expect(ok.success).toBe(true);
  });

  it("rechaza un item o un orderId fuera de longitud", () => {
    expect(
      ingestEventSchema.safeParse({
        type: "event",
        visitorId: "v-1",
        name: "share",
        orderId: "x".repeat(129),
      }).success,
    ).toBe(false);

    expect(
      ingestEventSchema.safeParse({
        type: "event",
        visitorId: "v-1",
        name: "share",
        item: { id: "x".repeat(129) },
      }).success,
    ).toBe(false);
  });
});
