import { describe, expect, it } from "vitest";
import { pageDaySk, STATS_PAGE_DAY_PREFIX } from "../../../backend/src/lib/keys.js";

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
