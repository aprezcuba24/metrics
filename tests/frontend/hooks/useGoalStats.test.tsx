// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGoalStats } from "../../../frontend/src/hooks/useGoalStats";
import * as statsApi from "../../../frontend/src/services/api/stats";
import type { GoalStatsResponse } from "../../../frontend/src/types/stats";

vi.mock("../../../frontend/src/services/api/stats", () => ({
  getGoalStats: vi.fn(),
}));

function goalStats(
  overrides: Partial<GoalStatsResponse> & {
    goalId?: string;
  } = {},
): GoalStatsResponse {
  const { goalId = "g1", ...rest } = overrides;
  return {
    goal: {
      id: goalId,
      name: "Tienda",
      type: "app",
      url: "https://tienda.example",
    },
    days: 30,
    from: "2026-11-23",
    to: "2026-12-22",
    totals: {
      clicks: 4,
      previews: 1,
      visits: 3,
      uniqueVisitors: 2,
      conversions: 1,
      conversionValue: 10,
      joinIntent: 0,
    },
    sessions: {
      total: 8,
      viaMessage: 3,
      direct: 5,
      google: 0,
      ai: 0,
      referral: 0,
    },
    messages: [],
    channels: [],
    events: [],
    funnels: [],
    ...rest,
  };
}

describe("useGoalStats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("carga el reporte de un objetivo por su id y periodo", async () => {
    vi.mocked(statsApi.getGoalStats).mockResolvedValue(goalStats());

    const { result } = renderHook(() => useGoalStats("g1", 30));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.data?.goal.name).toBe("Tienda");
    expect(statsApi.getGoalStats).toHaveBeenCalledWith("g1", 30);
  });

  it("expone el error si la API falla", async () => {
    vi.mocked(statsApi.getGoalStats).mockRejectedValue(
      new Error("Objetivo no encontrado"),
    );

    const { result } = renderHook(() => useGoalStats("missing", 30));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBe("Objetivo no encontrado");
  });

  it("vuelve a pedir los datos al cambiar el periodo", async () => {
    vi.mocked(statsApi.getGoalStats).mockImplementation(async (_id, days) =>
      goalStats({ days }),
    );

    const { result, rerender } = renderHook(
      ({ days }: { days: number }) => useGoalStats("g1", days),
      { initialProps: { days: 30 } },
    );
    await waitFor(() => expect(result.current.data?.days).toBe(30));

    rerender({ days: 7 });
    await waitFor(() => expect(result.current.data?.days).toBe(7));
    expect(statsApi.getGoalStats).toHaveBeenCalledWith("g1", 7);
  });

  it("ignora una respuesta atrasada de un periodo anterior", async () => {
    let resolveFirst: ((value: GoalStatsResponse) => void) | undefined;
    vi.mocked(statsApi.getGoalStats)
      .mockImplementationOnce(
        () =>
          new Promise<GoalStatsResponse>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce(goalStats({ days: 7 }));

    const { result, rerender } = renderHook(
      ({ days }: { days: number }) => useGoalStats("g1", days),
      { initialProps: { days: 30 } },
    );

    rerender({ days: 7 });
    await waitFor(() => expect(result.current.data?.days).toBe(7));

    await act(async () => {
      resolveFirst?.(goalStats({ days: 30 }));
    });
    expect(result.current.data?.days).toBe(7);
    expect(result.current.loading).toBe(false);
  });
});
