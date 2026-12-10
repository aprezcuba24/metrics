import { describe, expect, it } from "vitest";
import { dailyVisitorHash } from "../../../backend/src/lib/visitor.js";

describe("dailyVisitorHash", () => {
  const day1 = new Date("2026-12-09T10:00:00.000Z");
  const day1Later = new Date("2026-12-09T23:59:59.000Z");
  const day2 = new Date("2026-12-10T00:00:01.000Z");

  it("es determinista dentro del mismo día y no contiene la IP", () => {
    const h1 = dailyVisitorHash("203.0.113.10", "Mozilla/5.0", "sal-1", day1);
    const h2 = dailyVisitorHash(
      "203.0.113.10",
      "Mozilla/5.0",
      "sal-1",
      day1Later,
    );

    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
    expect(h1).not.toContain("203.0.113.10");
  });

  it("cambia al cambiar el día, la IP, el user-agent o la sal", () => {
    const base = dailyVisitorHash("203.0.113.10", "Mozilla/5.0", "sal-1", day1);
    expect(
      dailyVisitorHash("203.0.113.10", "Mozilla/5.0", "sal-1", day2),
    ).not.toBe(base);
    expect(
      dailyVisitorHash("203.0.113.11", "Mozilla/5.0", "sal-1", day1),
    ).not.toBe(base);
    expect(
      dailyVisitorHash("203.0.113.10", "Safari/17", "sal-1", day1),
    ).not.toBe(base);
    expect(
      dailyVisitorHash("203.0.113.10", "Mozilla/5.0", "sal-2", day1),
    ).not.toBe(base);
  });
});
