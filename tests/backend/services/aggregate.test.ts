import { beforeEach, describe, expect, it, vi } from "vitest";
import { itemHash } from "../../../backend/src/lib/keys.js";
import {
  aggregateEntry,
  aggregateEvent,
  aggregateGoalEvent,
  buildGoalDayIncrement,
  buildPageDayIncrement,
  buildStatsIncrement,
  hourBucket,
} from "../../../backend/src/services/aggregate.js";
import type {
  AggregatableEntry,
  AggregatableEvent,
  AggregatableGoalEvent,
} from "../../../backend/src/types/stats.js";

const mockApplyStatsIncrement = vi.fn();
const mockApplyPageEntry = vi.fn();
const mockApplyGoalEvent = vi.fn();
const mockGetFunnelJourney = vi.fn();
const mockListActiveFunnelsForSite = vi.fn();

vi.mock("../../../backend/src/repositories/stats.js", () => ({
  applyStatsIncrement: (...args: unknown[]) => mockApplyStatsIncrement(...args),
  applyPageEntry: (...args: unknown[]) => mockApplyPageEntry(...args),
  applyGoalEvent: (...args: unknown[]) => mockApplyGoalEvent(...args),
  getFunnelJourney: (...args: unknown[]) => mockGetFunnelJourney(...args),
}));

vi.mock("../../../backend/src/services/funnels.js", () => ({
  listActiveFunnelsForSite: (...args: unknown[]) =>
    mockListActiveFunnelsForSite(...args),
}));

const baseEvent = {
  PK: "TENANT#t1#LINK#c1",
  tenantId: "t1",
  code: "c1",
  messageId: "m1",
  channelId: "ch1",
  goalId: "g1",
  ts: "2026-12-09T15:42:10.000Z",
};

describe("hourBucket", () => {
  it("extrae yyyy-mm-ddThh en UTC", () => {
    expect(hourBucket("2026-12-09T15:42:10.000Z")).toBe("2026-12-09T15");
    expect(hourBucket("2026-12-09T10:00:00-05:00")).toBe("2026-12-09T15");
  });
});

describe("buildStatsIncrement", () => {
  it("construye incremento para click con visitorHash y firstEventAt", () => {
    const event: AggregatableEvent = {
      ...baseEvent,
      SK: "CLICK#2026-12-09T15:42:10.000Z#e1",
      type: "click",
      goalType: "whatsapp_group",
      visitorHash: "hash-1",
      userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36",
      country: "es",
      expiresAt: 1800000000,
    };

    const inc = buildStatsIncrement(event);
    expect(inc.clicks).toBe(1);
    expect(inc.previews).toBe(0);
    expect(inc.visits).toBe(0);
    expect(inc.conversions).toBe(0);
    expect(inc.visitorKey).toBe("hash-1");
    expect(inc.visitorExpiresAt).toBe(1800000000);
    expect(inc.setsFirstEventAt).toBe(true);
    expect(inc.hour).toBe("2026-12-09T15");
    expect(inc.dimensions).toEqual({
      device: "mobile",
      os: "android",
      country: "ES",
    });
  });

  it("construye incremento para preview sin visitante ni firstEventAt ni dimensiones", () => {
    const event: AggregatableEvent = {
      ...baseEvent,
      SK: "PREVIEW#2026-12-09T15:42:10.000Z#e2",
      type: "preview",
      goalType: "telegram",
      visitorHash: "hash-bot",
    };

    const inc = buildStatsIncrement(event);
    expect(inc.previews).toBe(1);
    expect(inc.visitorKey).toBeUndefined();
    expect(inc.setsFirstEventAt).toBe(false);
    expect(inc.dimensions).toBeUndefined();
  });

  it("construye incremento para visit con visitorId", () => {
    const event: AggregatableEvent = {
      ...baseEvent,
      SK: "VISIT#2026-12-09T15:42:10.000Z#e3",
      type: "visit",
      goalType: "app",
      visitorId: "vis-1",
    };

    const inc = buildStatsIncrement(event);
    expect(inc.visits).toBe(1);
    expect(inc.visitorKey).toBe("vis-1");
    expect(inc.setsFirstEventAt).toBe(true);
    expect(inc.dimensions?.page).toBe("unknown");
  });

  it("la visita genera la dimensión page; click y conversión no", () => {
    const visit = buildStatsIncrement({
      ...baseEvent,
      SK: "VISIT#2026-12-09T15:42:10.000Z#e3",
      type: "visit",
      goalType: "app",
      visitorId: "vis-1",
      path: "/producto/arroz-1kg",
    });
    expect(visit.dimensions?.page).toBe("/producto/arroz-1kg");

    const click = buildStatsIncrement({
      ...baseEvent,
      SK: "CLICK#2026-12-09T15:42:10.000Z#e1",
      type: "click",
      goalType: "telegram",
      visitorHash: "h",
    });
    expect(click.dimensions?.page).toBeUndefined();

    const conv = buildStatsIncrement({
      ...baseEvent,
      SK: "CONV#2026-12-09T15:42:10.000Z#e4",
      type: "conversion",
      goalType: "app",
      visitorId: "vis-1",
      path: "/ignorada",
    });
    expect(conv.dimensions?.page).toBeUndefined();
  });

  it("construye incremento para conversion con valor", () => {
    const event: AggregatableEvent = {
      ...baseEvent,
      SK: "CONV#2026-12-09T15:42:10.000Z#e4",
      type: "conversion",
      goalType: "app",
      visitorId: "vis-1",
      value: 49.5,
    };

    const inc = buildStatsIncrement(event);
    expect(inc.conversions).toBe(1);
    expect(inc.conversionValue).toBe(49.5);
    expect(inc.visitorKey).toBeUndefined();
    expect(inc.setsFirstEventAt).toBe(false);
  });
});

describe("aggregateEvent", () => {
  beforeEach(() => {
    mockApplyStatsIncrement.mockReset();
  });

  it("aplica el incremento en el primer intento si el visitante es nuevo", async () => {
    mockApplyStatsIncrement.mockResolvedValueOnce("applied");

    const result = await aggregateEvent({
      ...baseEvent,
      SK: "CLICK#2026-12-09T15:42:10.000Z#e1",
      type: "click",
      goalType: "whatsapp_group",
      visitorHash: "hash-1",
    });

    expect(result).toBe("applied");
    expect(mockApplyStatsIncrement).toHaveBeenCalledTimes(1);
    expect(mockApplyStatsIncrement).toHaveBeenCalledWith(
      expect.objectContaining({ clicks: 1, visitorKey: "hash-1" }),
      expect.objectContaining({ includeVisitor: true }),
    );
  });

  it("omite el evento si ya estaba agregado", async () => {
    mockApplyStatsIncrement.mockResolvedValueOnce("already_aggregated");

    const result = await aggregateEvent({
      ...baseEvent,
      SK: "CLICK#2026-12-09T15:42:10.000Z#e1",
      type: "click",
      goalType: "whatsapp_group",
      visitorHash: "hash-1",
    });

    expect(result).toBe("skipped");
    expect(mockApplyStatsIncrement).toHaveBeenCalledTimes(1);
  });

  it("reintenta sin VISITOR si el visitante ya existía", async () => {
    mockApplyStatsIncrement
      .mockResolvedValueOnce("visitor_exists")
      .mockResolvedValueOnce("applied");

    const result = await aggregateEvent({
      ...baseEvent,
      SK: "VISIT#2026-12-09T15:42:10.000Z#e3",
      type: "visit",
      goalType: "app",
      visitorId: "vis-1",
    });

    expect(result).toBe("applied");
    expect(mockApplyStatsIncrement).toHaveBeenCalledTimes(2);
    expect(mockApplyStatsIncrement.mock.calls[0][1].includeVisitor).toBe(true);
    expect(mockApplyStatsIncrement.mock.calls[1][1].includeVisitor).toBe(false);
  });
});

describe("aggregateEntry", () => {
  const entry: AggregatableEntry = {
    PK: "TENANT#t1#ENTRIES",
    SK: "ENTRY#2026-12-09T23:59:59.000Z#e9",
    type: "entry",
    tenantId: "t1",
    visitorId: "vis-1",
    path: "/producto/arroz-1kg",
    viaMessage: true,
    ts: "2026-12-09T23:59:59.000Z",
  };

  beforeEach(() => {
    mockApplyPageEntry.mockReset();
  });

  it("construye el incremento diario en UTC con siteKey y fuente", () => {
    expect(buildPageDayIncrement(entry)).toEqual({
      eventPk: entry.PK,
      eventSk: entry.SK,
      tenantId: "t1",
      day: "2026-12-09",
      siteKey: "unknown",
      path: "/producto/arroz-1kg",
      source: "message",
    });
    expect(
      buildPageDayIncrement({
        ...entry,
        viaMessage: undefined,
        siteKey: "goal:g-1",
        source: "google",
      }),
    ).toEqual({
      eventPk: entry.PK,
      eventSk: entry.SK,
      tenantId: "t1",
      day: "2026-12-09",
      siteKey: "goal:g-1",
      path: "/producto/arroz-1kg",
      source: "google",
    });
    expect(
      buildPageDayIncrement({ ...entry, viaMessage: undefined, source: undefined })
        .source,
    ).toBe("direct");
  });

  it("aplica la entrada y omite si ya estaba agregada (idempotente)", async () => {
    mockApplyPageEntry.mockResolvedValueOnce("applied");
    expect(await aggregateEntry(entry)).toBe("applied");

    mockApplyPageEntry.mockResolvedValueOnce("already_aggregated");
    expect(await aggregateEntry(entry)).toBe("skipped");
    expect(mockApplyPageEntry).toHaveBeenCalledTimes(2);
  });
});

describe("aggregateGoalEvent", () => {
  const event: AggregatableGoalEvent = {
    PK: "TENANT#t1#VISITOR#v1",
    SK: "EVENT#2026-12-09T23:59:59.000Z#e10",
    type: "event",
    tenantId: "t1",
    visitorId: "v1",
    siteKey: "goal:g-1",
    name: "share",
    item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" },
    ts: "2026-12-09T23:59:59.000Z",
  };

  beforeEach(() => {
    mockApplyGoalEvent.mockReset();
    mockGetFunnelJourney.mockReset();
    mockListActiveFunnelsForSite.mockReset();
    mockListActiveFunnelsForSite.mockResolvedValue([]);
    mockGetFunnelJourney.mockResolvedValue(null);
  });

  it("cuenta el evento y el elemento en el día UTC", () => {
    expect(buildGoalDayIncrement(event)).toEqual({
      eventPk: event.PK,
      eventSk: event.SK,
      tenantId: "t1",
      day: "2026-12-09",
      siteKey: "goal:g-1",
      type: "event",
      name: "share",
      count: 1,
      value: 0,
      item: {
        hash: itemHash("product", "arroz-1kg"),
        id: "arroz-1kg",
        type: "product",
        name: "Arroz 1 kg",
      },
    });
  });

  it("sin id usa el nombre; solo type no crea fila de elemento", () => {
    expect(
      buildGoalDayIncrement({
        ...event,
        item: { type: "product", name: "Arroz 1 kg" },
      }).item,
    ).toEqual({
      hash: itemHash("product", "Arroz 1 kg"),
      type: "product",
      name: "Arroz 1 kg",
    });
    expect(
      buildGoalDayIncrement({ ...event, item: { type: "product" } }).item,
    ).toBeUndefined();
    expect(buildGoalDayIncrement({ ...event, item: undefined }).item).toBeUndefined();
  });

  it("separa conversión de evento y usa nombre vacío y sitio unknown", () => {
    const conversion = buildGoalDayIncrement({
      ...event,
      type: "conversion",
      name: undefined,
      siteKey: undefined,
      value: 24.5,
    });
    expect(conversion.type).toBe("conversion");
    expect(conversion.name).toBe("");
    expect(conversion.siteKey).toBe("unknown");
    expect(conversion.value).toBe(24.5);
    expect(buildGoalDayIncrement({ ...event, type: "conversion" }).type).toBe(
      "conversion",
    );
  });

  it("aplica el evento y omite si ya estaba agregado", async () => {
    mockApplyGoalEvent.mockResolvedValueOnce("applied");
    expect(await aggregateGoalEvent(event)).toBe("applied");

    mockApplyGoalEvent.mockResolvedValueOnce("already_aggregated");
    expect(await aggregateGoalEvent(event)).toBe("skipped");
    expect(mockApplyGoalEvent).toHaveBeenCalledTimes(2);
  });

  it("avanza la plantilla virtual y reintenta si el recorrido cambió", async () => {
    const sale = {
      id: "sale",
      tenantId: "t1",
      goalId: "g-1",
      name: "Venta",
      steps: ["view_item", "add_to_cart", "begin_checkout", "purchase"],
      windowDays: 7,
      active: true,
      version: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const view = {
      ...event,
      name: "view_item",
      SK: "EVENT#2026-12-09T10:00:00.000Z#e-view",
      ts: "2026-12-09T10:00:00.000Z",
    };
    mockListActiveFunnelsForSite.mockResolvedValue([sale]);
    mockApplyGoalEvent
      .mockResolvedValueOnce("journey_conflict")
      .mockResolvedValueOnce("applied");

    expect(await aggregateGoalEvent(view)).toBe("applied");
    expect(mockListActiveFunnelsForSite).toHaveBeenCalledWith("t1", "goal:g-1");
    expect(mockGetFunnelJourney).toHaveBeenCalledWith(
      view.PK,
      "g-1",
      "sale",
      1,
    );
    expect(mockApplyGoalEvent).toHaveBeenCalledTimes(2);
    expect(mockApplyGoalEvent.mock.calls[1]?.[2]).toEqual([
      expect.objectContaining({
        funnelId: "sale",
        version: 1,
        expectedRevision: null,
        stepIndexes: [0],
        day: "2026-12-09",
      }),
    ]);
  });

  it("no avanza un embudo si el evento no es uno de sus pasos", async () => {
    mockListActiveFunnelsForSite.mockResolvedValue([
      {
        id: "sale",
        goalId: "g-1",
        steps: ["view_item", "purchase"],
        windowDays: 7,
        version: 1,
        active: true,
      },
    ]);
    mockApplyGoalEvent.mockResolvedValueOnce("applied");

    expect(await aggregateGoalEvent(event)).toBe("applied");
    expect(mockGetFunnelJourney).not.toHaveBeenCalled();
    expect(mockApplyGoalEvent).toHaveBeenCalledWith(
      expect.objectContaining({ name: "share" }),
      expect.any(String),
    );
  });

  it("usa la versión actual y el origen compartido de cada objetivo", async () => {
    mockListActiveFunnelsForSite.mockResolvedValue([
      {
        id: "sale",
        goalId: "g-2",
        steps: ["view_item", "purchase"],
        windowDays: 7,
        version: 2,
        active: true,
      },
      {
        id: "sale",
        goalId: "g-1",
        steps: ["view_item", "purchase"],
        windowDays: 7,
        version: 3,
        active: true,
      },
    ]);
    mockApplyGoalEvent.mockResolvedValueOnce("applied");

    await aggregateGoalEvent({
      ...event,
      name: "view_item",
      siteKey: "origin:https://tienda.example",
    });

    expect(mockListActiveFunnelsForSite).toHaveBeenCalledWith(
      "t1",
      "origin:https://tienda.example",
    );
    expect(mockGetFunnelJourney.mock.calls.map((call) => call.slice(1))).toEqual([
      ["g-1", "sale", 3],
      ["g-2", "sale", 2],
    ]);
  });
});
