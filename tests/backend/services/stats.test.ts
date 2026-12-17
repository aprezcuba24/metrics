import { describe, expect, it, vi } from "vitest";
import * as statsRepo from "../../../backend/src/repositories/stats.js";
import type { Channel } from "../../../backend/src/types/channel.js";
import type { Link } from "../../../backend/src/types/link.js";
import {
  buildPagesByChannel,
  conversionRate,
  ctr,
  fillHourlyCurve,
  getPagesStats,
  groupByPublishHour,
  groupByWeekday,
  mergeDimensions,
  sumTotals,
  timeToFirstEvent,
} from "../../../backend/src/services/stats.js";
import type { MessageOverviewRow } from "../../../backend/src/types/stats.js";

vi.mock("../../../backend/src/repositories/stats.js");

describe("stats service pure calculations", () => {
  it("calcula CTR y tasa de conversión con protección frente a cero", () => {
    expect(ctr(25, 100)).toBe(0.25);
    expect(ctr(10, 0)).toBeNull();
    expect(conversionRate(5, 20)).toBe(0.25);
    expect(conversionRate(5, 0)).toBeNull();
  });

  it("suma contadores correctamente", () => {
    const total = sumTotals([
      {
        clicks: 2,
        previews: 1,
        visits: 0,
        uniqueVisitors: 2,
        conversions: 0,
        conversionValue: 0,
      },
      {
        clicks: 0,
        previews: 0,
        visits: 3,
        uniqueVisitors: 2,
        conversions: 1,
        conversionValue: 49.5,
      },
    ]);
    expect(total).toEqual({
      clicks: 2,
      previews: 1,
      visits: 3,
      uniqueVisitors: 4,
      conversions: 1,
      conversionValue: 49.5,
    });
  });

  it("calcula tiempo al primer evento en segundos", () => {
    expect(
      timeToFirstEvent("2026-12-09T10:00:00.000Z", "2026-12-09T10:05:30.000Z"),
    ).toBe(330);
    expect(timeToFirstEvent(null, "2026-12-09T10:05:30.000Z")).toBeNull();
    expect(
      timeToFirstEvent("2026-12-09T10:05:30.000Z", "2026-12-09T10:00:00.000Z"),
    ).toBeNull();
  });

  it("rellena la curva de 48 horas con ceros y agrega horas repetidas", () => {
    const curve = fillHourlyCurve(
      "2026-12-09T10:15:00.000Z",
      [
        {
          hour: "2026-12-09T10",
          clicks: 2,
          previews: 0,
          visits: 0,
          uniqueVisitors: 2,
          conversions: 0,
          conversionValue: 0,
        },
        {
          hour: "2026-12-09T10",
          clicks: 0,
          previews: 0,
          visits: 1,
          uniqueVisitors: 1,
          conversions: 0,
          conversionValue: 0,
        },
      ],
      48,
    );
    expect(curve).toHaveLength(48);
    expect(curve[0]?.hour).toBe("2026-12-09T10");
    expect(curve[0]?.uniqueVisitors).toBe(3);
    expect(curve[1]?.uniqueVisitors).toBe(0);
    expect(curve[47]?.hour).toBe("2026-12-11T09");
  });

  it("fusiona y ordena dimensiones por conteo descendente", () => {
    const breakdown = mergeDimensions([
      { dimension: "device", value: "mobile", count: 3 },
      { dimension: "device", value: "mobile", count: 2 },
      { dimension: "device", value: "desktop", count: 4 },
      { dimension: "os", value: "android", count: 5 },
      { dimension: "country", value: "ES", count: 7 },
    ]);
    expect(breakdown.device).toEqual([
      { value: "mobile", count: 5 },
      { value: "desktop", count: 4 },
    ]);
    expect(breakdown.os).toEqual([{ value: "android", count: 5 }]);
    expect(breakdown.country).toEqual([{ value: "ES", count: 7 }]);
  });

  it("agrupa por día de la semana y hora respetando tz y excluyendo sin publishedAt", () => {
    const rows: MessageOverviewRow[] = [
      {
        messageId: "m1",
        title: "Con fecha",
        publishedAt: "2026-12-09T23:30:00.000Z", // Mié 23:30 UTC -> Jue 00:30 Europe/Madrid
        firstEventAt: null,
        clicks: 4,
        previews: 0,
        visits: 0,
        uniqueVisitors: 3,
        conversions: 0,
        conversionValue: 0,
        joinIntent: 3,
        exposedAudience: 100,
        ctr: 0.03,
        conversionRate: null,
      },
      {
        messageId: "m2",
        title: "Sin fecha",
        publishedAt: null,
        firstEventAt: null,
        clicks: 10,
        previews: 0,
        visits: 0,
        uniqueVisitors: 10,
        conversions: 0,
        conversionValue: 0,
        joinIntent: 10,
        exposedAudience: 100,
        ctr: 0.1,
        conversionRate: null,
      },
    ];

    const byWeekday = groupByWeekday(rows, "Europe/Madrid");
    const thursday = byWeekday.find((d) => d.key === 4);
    expect(thursday?.messagesCount).toBe(1);
    expect(thursday?.uniqueVisitors).toBe(3);

    const byHour = groupByPublishHour(rows, "Europe/Madrid");
    expect(byHour[0]?.messagesCount).toBe(1);
    expect(byHour[0]?.uniqueVisitors).toBe(3);
  });
});

describe("páginas de entrada", () => {
  it("mergeDimensions agrupa page ordenado por conteo", () => {
    const merged = mergeDimensions([
      { dimension: "page", value: "/a", count: 2 },
      { dimension: "page", value: "/b", count: 5 },
      { dimension: "page", value: "/a", count: 4 },
      { dimension: "device", value: "mobile", count: 1 },
    ]);
    expect(merged.page).toEqual([
      { value: "/a", count: 6 },
      { value: "/b", count: 5 },
    ]);
    expect(merged.device).toEqual([{ value: "mobile", count: 1 }]);
  });

  it("buildPagesByChannel separa canales, ignora otras dimensiones y ordena por total", () => {
    const link = (code: string, channelId: string) =>
      ({ code, channelId }) as unknown as Link;
    const channels = new Map([
      ["c1", { id: "c1", name: "Grupo A", network: "whatsapp" }],
      ["c2", { id: "c2", name: "Grupo B", network: "telegram" }],
    ]) as unknown as Map<string, Channel>;

    const rows = buildPagesByChannel(
      [link("l1", "c1"), link("l2", "c2"), link("l3", "c1"), link("l4", "c1")],
      [
        [
          { dimension: "page", value: "/a", count: 2 },
          { dimension: "device", value: "mobile", count: 9 },
        ],
        [{ dimension: "page", value: "/x", count: 10 }],
        [{ dimension: "page", value: "/a", count: 1 }],
        [],
      ],
      channels,
    );

    expect(rows.map((r) => [r.channelId, r.total])).toEqual([
      ["c2", 10],
      ["c1", 3],
    ]);
    expect(rows[1].items).toEqual([{ value: "/a", count: 3 }]);
    expect(rows[1].channelName).toBe("Grupo A");
  });
});

describe("getPagesStats", () => {
  it("suma días, respeta el rango, ordena y limita a 50", async () => {
    const many = Array.from({ length: 60 }, (_, i) => ({
      siteKey: "unknown",
      path: `/p${i}`,
      entries: 1,
      viaMessage: 0,
      google: 0,
      ai: 0,
      referral: 0,
    }));
    vi.mocked(statsRepo.queryPageDays).mockResolvedValue([
      {
        siteKey: "goal:g-1",
        path: "/top",
        entries: 3,
        viaMessage: 1,
        google: 0,
        ai: 0,
        referral: 0,
      },
      {
        siteKey: "goal:g-1",
        path: "/top",
        entries: 4,
        viaMessage: 2,
        google: 0,
        ai: 0,
        referral: 0,
      },
      ...many,
    ]);

    const res = await getPagesStats(
      "t1",
      7,
      new Date("2026-12-15T10:00:00.000Z"),
    );

    expect(statsRepo.queryPageDays).toHaveBeenCalledWith(
      "t1",
      "2026-12-09",
      "2026-12-15",
    );
    expect(res.days).toBe(7);
    expect(res.totalEntries).toBe(67);
    expect(res.pages).toHaveLength(50);
    expect(res.pages[0]).toEqual({ path: "/top", entries: 7, viaMessage: 3 });
  });
});
