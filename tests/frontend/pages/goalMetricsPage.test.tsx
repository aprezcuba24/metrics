// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ComparisonsGrid } from "../../../frontend/src/components/metrics/ComparisonsGrid";
import { GoalsPage } from "../../../frontend/src/pages/GoalsPage";
import { GoalMetricsPage } from "../../../frontend/src/pages/GoalMetricsPage";
import * as goalsApi from "../../../frontend/src/services/api/goals";
import * as statsApi from "../../../frontend/src/services/api/stats";
import type { Goal } from "../../../frontend/src/types/goal";
import type { GoalStatsResponse } from "../../../frontend/src/types/stats";

vi.mock("../../../frontend/src/services/api/stats", () => ({
  getGoalStats: vi.fn(),
}));
vi.mock("../../../frontend/src/services/api/goals");

afterEach(cleanup);

function appStats(
  overrides: Partial<GoalStatsResponse> = {},
): GoalStatsResponse {
  return {
    goal: {
      id: "g-app",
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
      direct: 2,
      google: 3,
      ai: 0,
      referral: 0,
    },
    messages: [
      {
        messageId: "m1",
        title: "Lanzamiento",
        clicks: 4,
        previews: 1,
        visits: 3,
        uniqueVisitors: 2,
        conversions: 1,
        conversionValue: 10,
      },
    ],
    channels: [
      {
        channelId: "c1",
        name: "Grupo A",
        clicks: 4,
        previews: 1,
        visits: 3,
        uniqueVisitors: 2,
        conversions: 1,
        conversionValue: 10,
      },
    ],
    events: [
      {
        type: "event",
        name: "share",
        count: 5,
        value: 0,
        items: [
          { id: "sku-1", type: "product", name: "Camiseta", count: 5, value: 0 },
        ],
      },
      {
        type: "conversion",
        name: "share",
        count: 1,
        value: 0,
        items: [],
      },
    ],
    ...overrides,
  };
}

function groupStats(): GoalStatsResponse {
  return {
    goal: {
      id: "g-wa",
      name: "Comunidad",
      type: "whatsapp_group",
      url: "https://chat.whatsapp.com/abc",
    },
    days: 30,
    from: "2026-11-23",
    to: "2026-12-22",
    totals: {
      clicks: 12,
      previews: 2,
      visits: 0,
      uniqueVisitors: 9,
      conversions: 0,
      conversionValue: 0,
      joinIntent: 9,
    },
    sessions: null,
    messages: [],
    channels: [
      {
        channelId: "c1",
        name: "Grupo A",
        clicks: 12,
        previews: 2,
        visits: 0,
        uniqueVisitors: 9,
        conversions: 0,
        conversionValue: 0,
      },
    ],
    events: [],
  };
}

function renderGoalPage(id: string) {
  return render(
    <MemoryRouter initialEntries={[`/metrics/goals/${id}`]}>
      <Routes>
        <Route path="/metrics/goals/:id" element={<GoalMetricsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("GoalMetricsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("muestra sesiones, eventos y tráfico de un objetivo app", async () => {
    vi.mocked(statsApi.getGoalStats).mockResolvedValue(appStats());
    renderGoalPage("g-app");

    await waitFor(() => expect(screen.getByText("Tienda")).toBeTruthy());
    expect(statsApi.getGoalStats).toHaveBeenCalledWith("g-app", 30);
    expect(screen.getByText("Sesiones por fuente")).toBeTruthy();
    expect(screen.getByText("Google orgánico")).toBeTruthy();
    expect(screen.getAllByText("share")).toHaveLength(2);
    expect(screen.getByText("Evento")).toBeTruthy();
    expect(screen.getByText("Conversión")).toBeTruthy();
    expect(screen.getByText("Lanzamiento").closest("a")?.getAttribute("href")).toBe(
      "/metrics/messages/m1",
    );
    expect(
      screen.getByText("Solo las que vienen de un mensaje. Valor: 10"),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Ver elementos de share (evento)" }),
    );
    expect(screen.getByText("Camiseta")).toBeTruthy();
  });

  it("un grupo muestra clics e intención de unirse, sin sesiones ni eventos", async () => {
    vi.mocked(statsApi.getGoalStats).mockResolvedValue(groupStats());
    renderGoalPage("g-wa");

    await waitFor(() => expect(screen.getByText("Comunidad")).toBeTruthy());
    expect(screen.getByText("Intención de unirse")).toBeTruthy();
    expect(screen.queryByText("Sesiones por fuente")).toBeNull();
    expect(screen.queryByText("Eventos")).toBeNull();
    expect(screen.getByText("Grupo A")).toBeTruthy();
    expect(screen.queryByText("Conversiones")).toBeNull();
  });

  it("explica cómo instrumentar si el objetivo app no tiene eventos", async () => {
    vi.mocked(statsApi.getGoalStats).mockResolvedValue(
      appStats({ events: [], sessions: { ...appStats().sessions!, total: 0 } }),
    );
    renderGoalPage("g-app");

    await waitFor(() =>
      expect(
        screen.getByText(/Instrumenta el sitio con mt.event o mt.track/),
      ).toBeTruthy(),
    );
    expect(screen.getByText("Aún no hay sesiones en este periodo.")).toBeTruthy();
  });

  it("muestra el error de la API", async () => {
    vi.mocked(statsApi.getGoalStats).mockRejectedValue(
      new Error("Objetivo no encontrado"),
    );
    renderGoalPage("missing");

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Objetivo no encontrado",
      ),
    );
  });

  it("cambia el periodo y vuelve a pedir el reporte", async () => {
    vi.mocked(statsApi.getGoalStats).mockImplementation(async (_id, days) =>
      appStats({ days, from: days === 7 ? "2026-12-16" : "2026-11-23" }),
    );
    renderGoalPage("g-app");
    await waitFor(() => expect(screen.getByText("Tienda")).toBeTruthy());

    fireEvent.change(screen.getByLabelText("Periodo"), {
      target: { value: "7" },
    });
    await waitFor(() =>
      expect(statsApi.getGoalStats).toHaveBeenCalledWith("g-app", 7),
    );
  });
});

describe("accesos al reporte del objetivo", () => {
  const goals: Goal[] = [
    {
      id: "g-app",
      tenantId: "t1",
      name: "Tienda",
      type: "app",
      url: "https://tienda.example",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(goalsApi.listGoals).mockResolvedValue(goals);
  });

  it("desde Objetivos el nombre y el botón abren el reporte", async () => {
    render(
      <MemoryRouter>
        <GoalsPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText("Tienda")).toBeTruthy());
    expect(screen.getByText("Tienda").closest("a")?.getAttribute("href")).toBe(
      "/metrics/goals/g-app",
    );
    expect(
      screen.getByLabelText("Ver reporte de Tienda").getAttribute("href"),
    ).toBe("/metrics/goals/g-app");
  });

  it("desde la gráfica Por objetivo cada nombre abre su reporte", () => {
    render(
      <MemoryRouter>
        <ComparisonsGrid
          byChannel={[]}
          byGoal={[
            {
              goalId: "g-app",
              name: "Tienda",
              type: "app",
              messagesCount: 1,
              clicks: 1,
              previews: 0,
              visits: 1,
              uniqueVisitors: 1,
              conversions: 0,
              conversionValue: 0,
              joinIntent: 0,
              exposedAudience: 10,
              ctr: 0.1,
              conversionRate: 0,
            },
          ]}
          byWeekday={[]}
          byPublishHour={[]}
        />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: "Tienda" }).getAttribute("href"),
    ).toBe("/metrics/goals/g-app");
  });
});
