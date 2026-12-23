import { describe, expect, it } from "vitest";
import {
  FUNNEL_PREFIX,
  GOAL_EVENT_PREFIX,
  GOAL_PREFIX,
  META_SK,
  ORDER_PREFIX,
  STATS_EVENT_DAY_PREFIX,
  STATS_FUNNEL_DAY_PREFIX,
  STATS_FUNNEL_ITEM_PREFIX,
  STATS_ITEM_DAY_PREFIX,
  VISITOR_PREFIX,
  funnelDaySk,
  funnelGoalPrefix,
  funnelItemDaySk,
  funnelSk,
  goalEventDaySk,
  goalEventSk,
  goalFunnelStatsPk,
  goalItemDaySk,
  itemHash,
  journeySk,
  orderPk,
  pageDaySk,
  siteStatsPk,
  STATS_PAGE_DAY_PREFIX,
  visitorEventsPk,
} from "../../../backend/src/lib/keys.js";

describe("claves de embudo", () => {
  it("usa un prefijo distinto de GOAL para no mezclar objetivos y embudos", () => {
    expect(FUNNEL_PREFIX).toBe("FUNNEL#");
    expect(funnelSk("g-1", "sale")).toBe("FUNNEL#g-1#sale");
    expect(funnelGoalPrefix("g-1")).toBe("FUNNEL#g-1#");
    expect(funnelSk("g-1", "sale").startsWith(GOAL_PREFIX)).toBe(false);
  });
});

describe("pageDaySk", () => {
  it("incluye día, siteKey y path", () => {
    expect(pageDaySk("2026-12-09", "goal:g-1", "/producto?id=5")).toBe(
      `${STATS_PAGE_DAY_PREFIX}2026-12-09#goal:g-1#/producto?id=5`,
    );
    expect(pageDaySk("2026-12-09", "unknown", "/")).toBe(
      `${STATS_PAGE_DAY_PREFIX}2026-12-09#unknown#/`,
    );
    expect(pageDaySk("2026-12-09", "origin:https://app.example", "/home")).toBe(
      `${STATS_PAGE_DAY_PREFIX}2026-12-09#origin:https://app.example#/home`,
    );
  });
});

describe("claves de evento de objetivo", () => {
  it("particiona el evento por visitante y ordena por ts UTC", () => {
    expect(visitorEventsPk("t-1", "v-1")).toBe(
      `TENANT#t-1#${VISITOR_PREFIX}v-1`,
    );
    expect(goalEventSk("2026-12-09T20:30:00.000Z", "e-1")).toBe(
      `${GOAL_EVENT_PREFIX}2026-12-09T20:30:00.000Z#e-1`,
    );
  });

  it("identifica la compra por sitio, tipo, nombre y orderId", () => {
    expect(orderPk("t-1", "goal:g-1", "conversion", "purchase", "ord-9")).toBe(
      `TENANT#t-1#${ORDER_PREFIX}goal:g-1#conversion#purchase#ord-9`,
    );
    expect(META_SK).toBe("META");
  });
});

describe("claves de contadores de objetivo", () => {
  it("particiona por sitio y separa evento y elemento", () => {
    expect(siteStatsPk("t-1", "goal:g-1")).toBe("TENANT#t-1#SITE#goal:g-1");
    expect(goalEventDaySk("2026-12-09", "event", "share")).toBe(
      `${STATS_EVENT_DAY_PREFIX}2026-12-09#event#share`,
    );
    expect(goalEventDaySk("2026-12-09", "conversion", "")).toBe(
      `${STATS_EVENT_DAY_PREFIX}2026-12-09#conversion#`,
    );
    expect(
      goalItemDaySk("2026-12-09", "event", "share", "abc"),
    ).toBe(`${STATS_ITEM_DAY_PREFIX}2026-12-09#event#share#abc`);
  });

  it("hashea tipo e id de forma estable y sin ambigüedad", () => {
    const a = itemHash("product", "arroz-1kg");
    expect(a).toBe(itemHash("product", "arroz-1kg"));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(itemHash("product", "a#b")).not.toBe(itemHash("product#a", "b"));
    expect(itemHash("", "Arroz 1 kg")).not.toBe(itemHash("product", "Arroz 1 kg"));
  });
});

describe("claves de avance de embudo", () => {
  it("guarda el recorrido por objetivo, embudo y versión", () => {
    expect(journeySk("g-1", "sale", 2)).toBe("JOURNEY#g-1#sale#2");
    expect(goalFunnelStatsPk("t-1", "g-1")).toBe("TENANT#t-1#GOAL#g-1");
    expect(funnelDaySk("sale", 1, "2026-12-09")).toBe(
      `${STATS_FUNNEL_DAY_PREFIX}sale#1#2026-12-09`,
    );
    expect(funnelItemDaySk("sale", 1, "2026-12-09", "abc")).toBe(
      `${STATS_FUNNEL_ITEM_PREFIX}sale#1#2026-12-09#abc`,
    );
  });
});


