import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../backend/src/app.js";
import * as statsService from "../../../backend/src/services/stats.js";

vi.mock("../../../backend/src/services/stats.js", () => ({
  getOverviewStats: vi.fn(),
  getMessageStats: vi.fn(),
  getPagesStats: vi.fn(),
}));

vi.mock("../../../backend/src/lib/auth.js", () => ({
  getTenantId: vi.fn(() => "tenant-1"),
  resolveTenantId: vi.fn(async () => "tenant-1"),
}));

describe("routes/stats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /v1/stats/overview pasa tz por defecto UTC", async () => {
    vi.mocked(statsService.getOverviewStats).mockResolvedValue({
      tz: "UTC",
      totals: {
        clicks: 0,
        previews: 0,
        visits: 0,
        uniqueVisitors: 0,
        conversions: 0,
        conversionValue: 0,
        joinIntent: 0,
        exposedAudience: 0,
        ctr: null,
        conversionRate: null,
      },
      messages: [],
      byChannel: [],
      byGoal: [],
      byWeekday: [],
      byPublishHour: [],
    });

    const res = await app.request("/v1/stats/overview");
    expect(res.status).toBe(200);
    expect(statsService.getOverviewStats).toHaveBeenCalledWith("tenant-1", "UTC");
  });

  it("GET /v1/stats/pages usa 30 días por defecto y valida el periodo", async () => {
    vi.mocked(statsService.getPagesStats).mockResolvedValue({
      days: 30,
      totalEntries: 0,
      pages: [],
    });

    const res = await app.request("/v1/stats/pages");
    expect(res.status).toBe(200);
    expect(statsService.getPagesStats).toHaveBeenCalledWith("tenant-1", 30);

    await app.request("/v1/stats/pages?days=7");
    expect(statsService.getPagesStats).toHaveBeenLastCalledWith("tenant-1", 7);

    const bad = await app.request("/v1/stats/pages?days=15");
    expect(bad.status).toBe(400);
  });

  it("GET /v1/stats/overview rechaza tz inválida con 400", async () => {
    const res = await app.request("/v1/stats/overview?tz=Invalid/Zone");
    expect(res.status).toBe(400);
  });

  it("GET /v1/stats/messages/:id pasa messageId y tz", async () => {
    vi.mocked(statsService.getMessageStats).mockResolvedValue({
      message: { id: "msg-1", title: "Hola", publishedAt: null },
      tz: "Europe/Madrid",
      kpis: {
        clicks: 0,
        previews: 0,
        visits: 0,
        uniqueVisitors: 0,
        conversions: 0,
        conversionValue: 0,
        joinIntent: 0,
        exposedAudience: 0,
        ctr: null,
        conversionRate: null,
      },
      timeToFirstEventSeconds: null,
      firstEventAt: null,
      hourly: [],
      links: [],
      breakdown: { device: [], os: [], country: [], page: [] },
      pagesByChannel: [],
    });

    const res = await app.request(
      "/v1/stats/messages/msg-1?tz=Europe/Madrid",
    );
    expect(res.status).toBe(200);
    expect(statsService.getMessageStats).toHaveBeenCalledWith(
      "tenant-1",
      "msg-1",
      "Europe/Madrid",
    );
  });
});
