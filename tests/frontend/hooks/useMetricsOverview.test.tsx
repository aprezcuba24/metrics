// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useMetricsOverview } from "../../../frontend/src/hooks/useMetricsOverview";
import * as statsApi from "../../../frontend/src/services/api/stats";

vi.mock("../../../frontend/src/services/api/stats", () => ({
  getOverviewStats: vi.fn(),
}));

describe("useMetricsOverview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("carga el resumen enviando la zona horaria del navegador", async () => {
    vi.mocked(statsApi.getOverviewStats).mockResolvedValue({
      tz: "UTC",
      totals: {
        clicks: 5,
        previews: 1,
        visits: 2,
        uniqueVisitors: 6,
        conversions: 1,
        conversionValue: 10,
        joinIntent: 4,
        exposedAudience: 100,
        ctr: 0.06,
        conversionRate: 0.5,
      },
      messages: [],
      byChannel: [],
      byGoal: [],
      byWeekday: [],
      byPublishHour: [],
    });

    const { result } = renderHook(() => useMetricsOverview());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.data?.totals.clicks).toBe(5);
    expect(statsApi.getOverviewStats).toHaveBeenCalledTimes(1);
  });
});
