import { describe, expect, it } from "vitest";
import {
  GOAL_EVENT_PREFIX,
  META_SK,
  ORDER_PREFIX,
  VISITOR_PREFIX,
  goalEventSk,
  orderPk,
  pageDaySk,
  STATS_PAGE_DAY_PREFIX,
  visitorEventsPk,
} from "../../../backend/src/lib/keys.js";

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

