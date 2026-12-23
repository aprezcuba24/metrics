// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGoalFunnels } from "../../../frontend/src/hooks/useGoalFunnels";
import * as funnelsApi from "../../../frontend/src/services/api/funnels";
import type { Funnel } from "../../../frontend/src/types/funnel";

vi.mock("../../../frontend/src/services/api/funnels", () => ({
  listGoalFunnels: vi.fn(),
  createGoalFunnel: vi.fn(),
  updateGoalFunnel: vi.fn(),
}));

function funnel(overrides: Partial<Funnel> = {}): Funnel {
  return {
    id: "sale",
    tenantId: "t1",
    goalId: "g1",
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

describe("useGoalFunnels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("carga los embudos del objetivo", async () => {
    vi.mocked(funnelsApi.listGoalFunnels).mockResolvedValue([funnel()]);
    const { result } = renderHook(() => useGoalFunnels("g1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items[0]?.name).toBe("Venta");
    expect(funnelsApi.listGoalFunnels).toHaveBeenCalledWith("g1");
  });

  it("expone el error si la API falla", async () => {
    vi.mocked(funnelsApi.listGoalFunnels).mockRejectedValue(
      new Error("Los embudos solo están disponibles en objetivos de tipo aplicación"),
    );
    const { result } = renderHook(() => useGoalFunnels("g-wa"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toEqual([]);
    expect(result.current.error).toContain("tipo aplicación");
  });

  it("ignora una respuesta atrasada de otro objetivo", async () => {
    let resolveFirst: ((value: Funnel[]) => void) | undefined;
    vi.mocked(funnelsApi.listGoalFunnels)
      .mockImplementationOnce(
        () =>
          new Promise<Funnel[]>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce([funnel({ goalId: "g2", name: "Otro" })]);

    const { result, rerender } = renderHook(
      ({ goalId }: { goalId: string }) => useGoalFunnels(goalId),
      { initialProps: { goalId: "g1" } },
    );

    rerender({ goalId: "g2" });
    await waitFor(() => expect(result.current.items[0]?.name).toBe("Otro"));

    await act(async () => {
      resolveFirst?.([funnel()]);
    });
    expect(result.current.items[0]?.name).toBe("Otro");
    expect(result.current.loading).toBe(false);
  });
});
