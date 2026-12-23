import { beforeEach, describe, expect, it, vi } from "vitest";
import * as channelsRepo from "../../../backend/src/repositories/channels.js";
import * as goalsRepo from "../../../backend/src/repositories/goals.js";
import * as linksRepo from "../../../backend/src/repositories/links.js";
import * as messagesRepo from "../../../backend/src/repositories/messages.js";
import * as statsRepo from "../../../backend/src/repositories/stats.js";
import * as funnelsService from "../../../backend/src/services/funnels.js";
import type { Channel } from "../../../backend/src/types/channel.js";
import type { Funnel } from "../../../backend/src/types/funnel.js";
import type { Goal } from "../../../backend/src/types/goal.js";
import type { Link } from "../../../backend/src/types/link.js";
import type { Message } from "../../../backend/src/types/message.js";
import {
  buildPagesByChannel,
  conversionRate,
  ctr,
  fillHourlyCurve,
  getGoalStats,
  getPagesStats,
  groupByPublishHour,
  groupByWeekday,
  mergeDimensions,
  sumTotals,
  timeToFirstEvent,
} from "../../../backend/src/services/stats.js";
import type { MessageOverviewRow } from "../../../backend/src/types/stats.js";

vi.mock("../../../backend/src/repositories/stats.js");
vi.mock("../../../backend/src/repositories/goals.js");
vi.mock("../../../backend/src/repositories/links.js");
vi.mock("../../../backend/src/repositories/messages.js");
vi.mock("../../../backend/src/repositories/channels.js");
vi.mock("../../../backend/src/services/funnels.js", () => ({
  listGoalFunnels: vi.fn(),
}));

function saleFunnel(overrides: Partial<Funnel> = {}): Funnel {
  return {
    id: "sale",
    tenantId: "t1",
    goalId: "g-app",
    name: "Venta",
    steps: ["view_item", "add_to_cart", "begin_checkout", "purchase"],
    windowDays: 7,
    active: true,
    version: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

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
  it("agrupa por sitio, parte la ruta, deriva fuentes y limita a 50 por sitio", async () => {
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
        path: "/producto?id=5&color=rojo",
        entries: 3,
        viaMessage: 1,
        google: 1,
        ai: 0,
        referral: 0,
      },
      {
        siteKey: "goal:g-1",
        path: "/producto?id=5&color=rojo",
        entries: 4,
        viaMessage: 2,
        google: 0,
        ai: 1,
        referral: 0,
      },
      {
        siteKey: "goal:g-2",
        path: "/mismo",
        entries: 2,
        viaMessage: 0,
        google: 0,
        ai: 0,
        referral: 1,
      },
      {
        siteKey: "unknown",
        path: "/legacy",
        entries: 5,
        viaMessage: 2,
        google: 0,
        ai: 0,
        referral: 0,
      },
      ...many,
    ]);
    vi.mocked(goalsRepo.listGoals).mockResolvedValue([
      {
        id: "g-1",
        tenantId: "t1",
        name: "Web Principal",
        type: "app",
        url: "https://web.example",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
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
    expect(goalsRepo.listGoals).toHaveBeenCalledWith("t1");
    expect(res.days).toBe(7);
    expect(res.totalEntries).toBe(74);
    expect(res.sites).toHaveLength(3);
    expect(res.sites[0]).toMatchObject({
      siteKey: "unknown",
      name: "Sin sitio",
      entries: 65,
    });
    expect(res.sites[0]!.pages).toHaveLength(50);
    expect(res.sites[1]).toMatchObject({
      siteKey: "goal:g-1",
      name: "Web Principal",
      entries: 7,
    });
    expect(res.sites[1]!.pages[0]).toEqual({
      path: "/producto?id=5&color=rojo",
      pathname: "/producto",
      params: [
        { key: "id", value: "5" },
        { key: "color", value: "rojo" },
      ],
      entries: 7,
      viaMessage: 3,
      direct: 2,
      google: 1,
      ai: 1,
      referral: 0,
    });
    expect(res.sites[2]).toMatchObject({
      siteKey: "goal:g-2",
      name: "Sitio eliminado",
      entries: 2,
    });
    expect(res.sites[2]!.pages[0]).toEqual({
      path: "/mismo",
      pathname: "/mismo",
      params: [],
      entries: 2,
      viaMessage: 0,
      direct: 1,
      google: 0,
      ai: 0,
      referral: 1,
    });
    const legacy = res.sites[0]!.pages.find((p) => p.path === "/legacy");
    expect(legacy).toEqual({
      path: "/legacy",
      pathname: "/legacy",
      params: [],
      entries: 5,
      viaMessage: 2,
      direct: 3,
      google: 0,
      ai: 0,
      referral: 0,
    });
  });
});

const appGoal: Goal = {
  id: "g-app",
  tenantId: "t1",
  name: "Mi App",
  type: "app",
  url: "https://miapp.example.com/tienda",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const groupGoal: Goal = {
  ...appGoal,
  id: "g-wa",
  name: "Grupo WA",
  type: "whatsapp_group",
  url: "https://chat.whatsapp.com/abc",
};

function hourly(
  overrides: Partial<{
    clicks: number;
    previews: number;
    visits: number;
    uniqueVisitors: number;
    conversions: number;
    conversionValue: number;
  }> = {},
) {
  return {
    hour: "2026-12-15T10",
    clicks: 0,
    previews: 0,
    visits: 0,
    uniqueVisitors: 0,
    conversions: 0,
    conversionValue: 0,
    ...overrides,
  };
}

function link(overrides: Partial<Link> & Pick<Link, "code">): Link {
  return {
    tenantId: "t1",
    messageId: "m-1",
    channelId: "ch-1",
    goalId: "g-app",
    goalType: "app",
    targetUrl: "https://miapp.example.com",
    active: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

const channel: Channel = {
  id: "ch-1",
  tenantId: "t1",
  name: "Instagram",
  network: "instagram",
  audienceSize: 100,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const message: Message = {
  id: "m-1",
  tenantId: "t1",
  title: "Campaña",
  text: "Texto",
  publishedAt: "2026-12-15T10:00:00.000Z",
  channelIds: ["ch-1"],
  goalIds: ["g-app"],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("getGoalStats", () => {
  const now = new Date("2026-12-15T18:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(messagesRepo.listMessages).mockResolvedValue([message]);
    vi.mocked(channelsRepo.listChannels).mockResolvedValue([channel]);
    vi.mocked(linksRepo.listLinksByGoal).mockResolvedValue([]);
    vi.mocked(statsRepo.queryHourly).mockResolvedValue([]);
    vi.mocked(statsRepo.queryPageDays).mockResolvedValue([]);
    vi.mocked(statsRepo.queryGoalEventDays).mockResolvedValue([]);
    vi.mocked(statsRepo.queryGoalItemDays).mockResolvedValue([]);
    vi.mocked(funnelsService.listGoalFunnels).mockResolvedValue([saleFunnel()]);
    vi.mocked(statsRepo.queryFunnelDays).mockResolvedValue([]);
    vi.mocked(statsRepo.queryFunnelItemDays).mockResolvedValue([]);
  });

  it("suma goal: y origin:, excluye sesiones de otro sitio y une elementos", async () => {
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(appGoal);
    vi.mocked(linksRepo.listLinksByGoal).mockResolvedValue([
      link({ code: "app-1" }),
    ]);
    vi.mocked(statsRepo.queryHourly).mockResolvedValue([
      hourly({ visits: 3, uniqueVisitors: 2, conversions: 1, conversionValue: 15 }),
    ]);
    vi.mocked(statsRepo.queryPageDays).mockResolvedValue([
      {
        siteKey: "goal:g-app",
        path: "/",
        entries: 4,
        viaMessage: 2,
        google: 1,
        ai: 0,
        referral: 0,
      },
      {
        siteKey: "origin:https://miapp.example.com",
        path: "/p",
        entries: 3,
        viaMessage: 0,
        google: 0,
        ai: 1,
        referral: 1,
      },
      {
        siteKey: "goal:other",
        path: "/",
        entries: 9,
        viaMessage: 9,
        google: 0,
        ai: 0,
        referral: 0,
      },
    ]);
    vi.mocked(statsRepo.queryGoalEventDays).mockImplementation(
      async (_tenant, siteKey) =>
        siteKey === "goal:g-app"
          ? [
              {
                day: "2026-12-14",
                type: "event",
                name: "share",
                count: 2,
                value: 0,
              },
              {
                day: "2026-12-14",
                type: "conversion",
                name: "share",
                count: 1,
                value: 0,
              },
            ]
          : [
              {
                day: "2026-12-15",
                type: "event",
                name: "share",
                count: 3,
                value: 0,
              },
            ],
    );
    vi.mocked(statsRepo.queryGoalItemDays).mockImplementation(
      async (_tenant, siteKey) =>
        siteKey === "goal:g-app"
          ? [
              {
                day: "2026-12-14",
                type: "event",
                name: "share",
                count: 2,
                value: 0,
                hash: "h1",
                itemId: "sku-1",
                itemType: "product",
                itemName: "Nombre viejo",
              },
            ]
          : [
              {
                day: "2026-12-15",
                type: "event",
                name: "share",
                count: 3,
                value: 0,
                hash: "h1",
                itemId: "sku-1",
                itemType: "product",
                itemName: "Nombre nuevo",
              },
            ],
    );

    const res = await getGoalStats("t1", "g-app", 7, now);

    expect(statsRepo.queryHourly).toHaveBeenCalledWith(
      "t1",
      "app-1",
      "2026-12-09T00",
      "2026-12-15T23",
    );
    expect(statsRepo.queryGoalEventDays).toHaveBeenCalledWith(
      "t1",
      "goal:g-app",
      "2026-12-09",
      "2026-12-15",
    );
    expect(statsRepo.queryGoalEventDays).toHaveBeenCalledWith(
      "t1",
      "origin:https://miapp.example.com",
      "2026-12-09",
      "2026-12-15",
    );
    expect(res.from).toBe("2026-12-09");
    expect(res.to).toBe("2026-12-15");
    expect(res.sessions).toEqual({
      total: 7,
      viaMessage: 2,
      direct: 2,
      google: 1,
      ai: 1,
      referral: 1,
    });
    expect(res.totals).toMatchObject({
      visits: 3,
      uniqueVisitors: 2,
      conversions: 1,
      conversionValue: 15,
      joinIntent: 0,
    });
    expect(res.messages).toHaveLength(1);
    expect(res.channels[0]).toMatchObject({ channelId: "ch-1", name: "Instagram" });
    expect(res.events).toEqual([
      {
        type: "event",
        name: "share",
        count: 5,
        value: 0,
        items: [
          {
            id: "sku-1",
            type: "product",
            name: "Nombre nuevo",
            count: 5,
            value: 0,
          },
        ],
      },
      {
        type: "conversion",
        name: "share",
        count: 1,
        value: 0,
        items: [],
      },
    ]);
  });

  it("en un grupo no consulta sesiones ni eventos y calcula joinIntent", async () => {
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(groupGoal);
    vi.mocked(linksRepo.listLinksByGoal).mockResolvedValue([
      link({
        code: "wa-1",
        goalId: "g-wa",
        goalType: "whatsapp_group",
      }),
    ]);
    vi.mocked(statsRepo.queryHourly).mockResolvedValue([
      hourly({ clicks: 4, uniqueVisitors: 3 }),
    ]);

    const res = await getGoalStats("t1", "g-wa", 30, now);

    expect(statsRepo.queryPageDays).not.toHaveBeenCalled();
    expect(statsRepo.queryGoalEventDays).not.toHaveBeenCalled();
    expect(statsRepo.queryGoalItemDays).not.toHaveBeenCalled();
    expect(funnelsService.listGoalFunnels).not.toHaveBeenCalled();
    expect(statsRepo.queryFunnelDays).not.toHaveBeenCalled();
    expect(statsRepo.queryFunnelItemDays).not.toHaveBeenCalled();
    expect(res.sessions).toBeNull();
    expect(res.events).toEqual([]);
    expect(res.funnels).toEqual([]);
    expect(res.totals).toMatchObject({
      clicks: 4,
      uniqueVisitors: 3,
      joinIntent: 3,
    });
  });

  it("limita a 50 mensajes y 50 elementos, y responde 404 si no existe", async () => {
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(appGoal);
    const manyLinks = Array.from({ length: 51 }, (_, i) =>
      link({ code: `c-${i}`, messageId: `m-${i}` }),
    );
    vi.mocked(linksRepo.listLinksByGoal).mockResolvedValue(manyLinks);
    vi.mocked(messagesRepo.listMessages).mockResolvedValue(
      manyLinks.map((item, i) => ({
        ...message,
        id: item.messageId,
        title: `Mensaje ${i}`,
      })),
    );
    vi.mocked(statsRepo.queryHourly).mockResolvedValue([
      hourly({ visits: 1, uniqueVisitors: 1 }),
    ]);
    vi.mocked(statsRepo.queryGoalEventDays).mockResolvedValue([
      {
        day: "2026-12-15",
        type: "event",
        name: "view_item",
        count: 51,
        value: 0,
      },
    ]);
    vi.mocked(statsRepo.queryGoalItemDays).mockResolvedValue(
      Array.from({ length: 51 }, (_, i) => ({
        day: "2026-12-15",
        type: "event" as const,
        name: "view_item",
        count: 51 - i,
        value: 0,
        hash: `h-${i}`,
        itemId: `sku-${i}`,
        itemName: `Item ${i}`,
      })),
    );

    const res = await getGoalStats("t1", "g-app", 7, now);
    expect(res.totals.visits).toBe(51);
    expect(res.messages).toHaveLength(50);
    expect(res.events[0]!.items).toHaveLength(50);
    expect(res.funnels).toEqual([
      {
        id: "sale",
        version: 1,
        steps: [
          { name: "view_item", count: 0 },
          { name: "add_to_cart", count: 0 },
          { name: "begin_checkout", count: 0 },
          { name: "purchase", count: 0 },
        ],
        completed: 0,
        completedWithoutItem: 0,
        items: [],
      },
    ]);

    vi.mocked(goalsRepo.getGoal).mockResolvedValue(null);
    await expect(getGoalStats("t1", "missing", 7, now)).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("suma los días de la versión actual y une el elemento de origen", async () => {
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(appGoal);
    vi.mocked(funnelsService.listGoalFunnels).mockResolvedValue([
      saleFunnel({ version: 2, active: false }),
    ]);
    vi.mocked(statsRepo.queryFunnelDays).mockResolvedValue([
      { day: "2026-12-14", steps: [10, 6, 4, 3, 0, 0, 0, 0] },
      { day: "2026-12-15", steps: [5, 2, 1, 1, 0, 0, 0, 0] },
    ]);
    vi.mocked(statsRepo.queryFunnelItemDays).mockResolvedValue([
      {
        day: "2026-12-14",
        hash: "h-arroz",
        count: 2,
        itemId: "arroz-1kg",
        itemType: "product",
        itemName: "Arroz",
      },
      {
        day: "2026-12-15",
        hash: "h-arroz",
        count: 1,
        itemId: "arroz-1kg",
        itemType: "product",
        itemName: "Arroz 1 kg",
      },
    ]);

    const res = await getGoalStats("t1", "g-app", 7, now);

    expect(statsRepo.queryFunnelDays).toHaveBeenCalledWith(
      "t1",
      "g-app",
      "sale",
      2,
      "2026-12-09",
      "2026-12-15",
    );
    expect(res.funnels).toEqual([
      {
        id: "sale",
        version: 2,
        steps: [
          { name: "view_item", count: 15 },
          { name: "add_to_cart", count: 8 },
          { name: "begin_checkout", count: 5 },
          { name: "purchase", count: 4 },
        ],
        completed: 4,
        completedWithoutItem: 1,
        items: [
          {
            id: "arroz-1kg",
            type: "product",
            name: "Arroz 1 kg",
            count: 3,
          },
        ],
      },
    ]);
  });

  it("limita a 50 elementos de origen y cuenta los completados sin elemento antes del corte", async () => {
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(appGoal);
    vi.mocked(statsRepo.queryFunnelDays).mockResolvedValue([
      { day: "2026-12-15", steps: [1400, 1380, 1330, 1330, 0, 0, 0, 0] },
    ]);
    vi.mocked(statsRepo.queryFunnelItemDays).mockResolvedValue(
      Array.from({ length: 51 }, (_, i) => ({
        day: "2026-12-15",
        hash: `h-${i}`,
        count: 51 - i,
        itemId: `sku-${i}`,
        itemName: `Item ${i}`,
      })),
    );

    const res = await getGoalStats("t1", "g-app", 7, now);
    const withItem = Array.from({ length: 51 }, (_, i) => 51 - i).reduce(
      (sum, count) => sum + count,
      0,
    );
    expect(res.funnels?.[0]?.completed).toBe(1330);
    expect(res.funnels?.[0]?.completedWithoutItem).toBe(1330 - withItem);
    expect(res.funnels?.[0]?.items).toHaveLength(50);
    expect(res.funnels?.[0]?.items[0]).toMatchObject({
      id: "sku-0",
      count: 51,
    });
  });

  it("si falla la lectura de embudos, el resto del reporte responde igual", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(appGoal);
    vi.mocked(funnelsService.listGoalFunnels).mockRejectedValue(
      new Error("Dynamo no responde"),
    );

    const res = await getGoalStats("t1", "g-app", 7, now);

    expect(res.events).toEqual([]);
    expect(res.sessions).not.toBeNull();
    expect(res.funnels).toBeNull();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
