import { describe, expect, it } from "vitest";
import { itemHash } from "../../../backend/src/lib/keys.js";
import { advanceFunnel } from "../../../backend/src/services/funnelProgress.js";
import type { Funnel } from "../../../backend/src/types/funnel.js";
import type { FunnelJourney } from "../../../backend/src/types/stats.js";

const sale: Pick<
  Funnel,
  "id" | "goalId" | "version" | "steps" | "windowDays"
> = {
  id: "sale",
  goalId: "g-1",
  version: 1,
  steps: ["view_item", "add_to_cart", "begin_checkout", "purchase"],
  windowDays: 7,
};

const rice = { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" };
const beans = { id: "frijol-1kg", type: "product", name: "Frijol 1 kg" };

function openJourney(
  overrides: Partial<FunnelJourney> = {},
): FunnelJourney {
  return {
    goalId: "g-1",
    funnelId: "sale",
    version: 1,
    startedAt: "2026-12-09T10:00:00.000Z",
    startedDay: "2026-12-09",
    reachedStep: 0,
    revision: 1,
    originItem: {
      hash: itemHash("product", "arroz-1kg"),
      id: "arroz-1kg",
      type: "product",
      name: "Arroz 1 kg",
    },
    ...overrides,
  };
}

describe("advanceFunnel", () => {
  it("abre el recorrido en el primer paso y avanza en orden", () => {
    const started = advanceFunnel(sale, null, {
      name: "view_item",
      ts: "2026-12-09T10:00:00.000Z",
      item: rice,
    });
    expect(started).toMatchObject({
      stepIndexes: [0],
      completed: false,
      changed: true,
      journey: {
        startedDay: "2026-12-09",
        reachedStep: 0,
        revision: 1,
        originItem: { id: "arroz-1kg" },
      },
    });

    const cart = advanceFunnel(sale, started!.journey, {
      name: "add_to_cart",
      ts: "2026-12-09T10:05:00.000Z",
      item: beans,
    });
    expect(cart).toMatchObject({
      stepIndexes: [1],
      completed: false,
      journey: { reachedStep: 1, revision: 2, originItem: { id: "arroz-1kg" } },
    });
  });

  it("un paso posterior da por superados los anteriores", () => {
    const started = advanceFunnel(sale, null, {
      name: "view_item",
      ts: "2026-12-09T10:00:00.000Z",
    })!;
    const bought = advanceFunnel(sale, started.journey, {
      name: "purchase",
      ts: "2026-12-09T11:00:00.000Z",
      item: rice,
    });
    expect(bought).toMatchObject({
      stepIndexes: [1, 2, 3],
      completed: true,
      journey: {
        reachedStep: 3,
        originItem: { id: "arroz-1kg", hash: itemHash("product", "arroz-1kg") },
      },
    });
  });

  it("un paso repetido o anterior no suma", () => {
    const journey = openJourney({ reachedStep: 1, revision: 2 });
    expect(
      advanceFunnel(sale, journey, {
        name: "add_to_cart",
        ts: "2026-12-09T10:10:00.000Z",
      }),
    ).toMatchObject({ changed: false, stepIndexes: [] });
    expect(
      advanceFunnel(sale, journey, {
        name: "view_item",
        ts: "2026-12-09T10:11:00.000Z",
      }),
    ).toMatchObject({ changed: false, stepIndexes: [] });
  });

  it("una compra sin el primer paso no abre el recorrido", () => {
    expect(
      advanceFunnel(sale, null, {
        name: "purchase",
        ts: "2026-12-09T10:00:00.000Z",
        item: rice,
      }),
    ).toBeNull();
  });

  it("el plazo justo sigue dentro y el vencido abre otro recorrido", () => {
    const journey = openJourney({ reachedStep: 1, revision: 2 });
    const onTime = advanceFunnel(sale, journey, {
      name: "purchase",
      ts: "2026-12-16T10:00:00.000Z",
    });
    expect(onTime).toMatchObject({
      completed: true,
      stepIndexes: [2, 3],
      journey: { startedDay: "2026-12-09", revision: 3 },
    });

    const expired = advanceFunnel(sale, journey, {
      name: "view_item",
      ts: "2026-12-16T10:00:00.001Z",
      item: beans,
    });
    expect(expired).toMatchObject({
      stepIndexes: [0],
      completed: false,
      journey: {
        startedAt: "2026-12-16T10:00:00.001Z",
        startedDay: "2026-12-16",
        reachedStep: 0,
        revision: 3,
        originItem: { id: "frijol-1kg" },
      },
    });
    expect(
      advanceFunnel(sale, journey, {
        name: "purchase",
        ts: "2026-12-16T10:00:00.001Z",
      }),
    ).toBeNull();
  });

  it("completar el embudo no reinicia el recorrido dentro del plazo", () => {
    const done = openJourney({ reachedStep: 3, revision: 4 });
    expect(
      advanceFunnel(sale, done, {
        name: "view_item",
        ts: "2026-12-10T10:00:00.000Z",
        item: beans,
      }),
    ).toMatchObject({ changed: false, stepIndexes: [] });
  });

  it("el recorrido cuenta en el día UTC en que empezó aunque cruce de día", () => {
    const started = advanceFunnel(sale, null, {
      name: "view_item",
      ts: "2026-12-09T23:50:00.000Z",
      item: rice,
    })!;
    const bought = advanceFunnel(sale, started.journey, {
      name: "purchase",
      ts: "2026-12-10T00:10:00.000Z",
    });
    expect(bought?.journey.startedDay).toBe("2026-12-09");
    expect(bought?.completed).toBe(true);
  });

  it("el elemento de origen es el primero de un paso, aunque llegue después", () => {
    const started = advanceFunnel(sale, null, {
      name: "view_item",
      ts: "2026-12-09T10:00:00.000Z",
    })!;
    expect(started.journey.originItem).toBeUndefined();

    const laterItem = advanceFunnel(sale, started.journey, {
      name: "view_item",
      ts: "2026-12-09T10:01:00.000Z",
      item: rice,
    });
    expect(laterItem).toMatchObject({
      changed: true,
      stepIndexes: [],
      journey: { originItem: { id: "arroz-1kg" }, revision: 2 },
    });

    const bought = advanceFunnel(sale, laterItem!.journey, {
      name: "purchase",
      ts: "2026-12-09T10:20:00.000Z",
      item: beans,
    });
    expect(bought?.journey.originItem?.id).toBe("arroz-1kg");
  });

  it("ignora un nombre que no es paso del embudo", () => {
    expect(
      advanceFunnel(sale, null, {
        name: "share",
        ts: "2026-12-09T10:00:00.000Z",
        item: rice,
      }),
    ).toBeNull();
  });
});
