// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useMessageStats } from "../../../frontend/src/hooks/useMessageStats";
import * as statsApi from "../../../frontend/src/services/api/stats";

vi.mock("../../../frontend/src/services/api/stats", () => ({
  getMessageStats: vi.fn(),
}));

describe("useMessageStats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("carga las métricas de un mensaje por su id", async () => {
    vi.mocked(statsApi.getMessageStats).mockResolvedValue({
      message: { id: "m1", title: "Lanzamiento", publishedAt: null },
      tz: "UTC",
      kpis: {
        clicks: 3,
        previews: 0,
        visits: 1,
        uniqueVisitors: 4,
        conversions: 0,
        conversionValue: 0,
        joinIntent: 3,
        exposedAudience: 50,
        ctr: 0.08,
        conversionRate: 0,
      },
      timeToFirstEventSeconds: null,
      firstEventAt: null,
      hourly: [],
      links: [],
      breakdown: { device: [], os: [], country: [] },
    });

    const { result } = renderHook(() => useMessageStats("m1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.data?.message.title).toBe("Lanzamiento");
    expect(statsApi.getMessageStats).toHaveBeenCalledWith(
      "m1",
      expect.any(String),
    );
  });
});
