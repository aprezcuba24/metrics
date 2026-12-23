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
import * as funnelsApi from "../../../frontend/src/services/api/funnels";
import * as goalsApi from "../../../frontend/src/services/api/goals";
import * as statsApi from "../../../frontend/src/services/api/stats";
import type { Funnel } from "../../../frontend/src/types/funnel";
import type { Goal } from "../../../frontend/src/types/goal";
import type {
  GoalFunnelStats,
  GoalStatsResponse,
} from "../../../frontend/src/types/stats";

vi.mock("../../../frontend/src/services/api/stats", () => ({
  getGoalStats: vi.fn(),
}));
vi.mock("../../../frontend/src/services/api/goals");
vi.mock("../../../frontend/src/services/api/funnels", () => ({
  listGoalFunnels: vi.fn(),
  createGoalFunnel: vi.fn(),
  updateGoalFunnel: vi.fn(),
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

afterEach(cleanup);

function saleResults(
  overrides: Partial<GoalFunnelStats> = {},
): GoalFunnelStats {
  return {
    id: "sale",
    version: 1,
    steps: [
      { name: "view_item", count: 10 },
      { name: "add_to_cart", count: 6 },
      { name: "begin_checkout", count: 4 },
      { name: "purchase", count: 3 },
    ],
    completed: 3,
    completedWithoutItem: 1,
    items: [{ id: "arroz-1kg", type: "product", name: "Arroz 1 kg", count: 2 }],
    ...overrides,
  };
}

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
    funnels: [saleResults()],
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
    funnels: [],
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
    vi.mocked(funnelsApi.listGoalFunnels).mockResolvedValue([saleFunnel()]);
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
    await waitFor(() => expect(screen.getByText("Embudos")).toBeTruthy());
    await waitFor(() => expect(screen.getByText("Venta")).toBeTruthy());
    expect(
      screen.getByText("view_item → add_to_cart → begin_checkout → purchase"),
    ).toBeTruthy();
    expect(screen.getByText("10 (100 %)")).toBeTruthy();
    expect(screen.getByText(/6 \(60 %\) · se perdieron 4/)).toBeTruthy();
    expect(screen.getByText(/3 \(30 %\) · se perdieron 1/)).toBeTruthy();
    expect(
      screen.getByText("Elemento que inició los recorridos completados"),
    ).toBeTruthy();
    expect(screen.getByText("Arroz 1 kg")).toBeTruthy();
    expect(screen.getByText("Sin elemento")).toBeTruthy();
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
    expect(screen.queryByText("Embudos")).toBeNull();
    expect(screen.getByText("Grupo A")).toBeTruthy();
    expect(screen.queryByText("Conversiones")).toBeNull();
    expect(funnelsApi.listGoalFunnels).not.toHaveBeenCalled();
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

  it("crea, reordena, edita y desactiva un embudo", async () => {
    vi.mocked(statsApi.getGoalStats).mockResolvedValue(appStats());
    const created = saleFunnel({
      id: "f-new",
      name: "Registro",
      steps: ["share", "view_item"],
      windowDays: 1,
    });
    vi.mocked(funnelsApi.createGoalFunnel).mockImplementation(async () => {
      vi.mocked(funnelsApi.listGoalFunnels).mockResolvedValue([
        saleFunnel(),
        created,
      ]);
      return created;
    });
    vi.mocked(funnelsApi.updateGoalFunnel).mockImplementation(
      async (_goalId, funnelId, input) => {
        const next = saleFunnel({
          id: funnelId,
          name: input.name,
          steps: input.steps,
          windowDays: input.windowDays,
          active: input.active,
          version: input.steps.join() === saleFunnel().steps.join() ? 1 : 2,
        });
        vi.mocked(funnelsApi.listGoalFunnels).mockResolvedValue([next]);
        return next;
      },
    );

    renderGoalPage("g-app");
    await waitFor(() => expect(screen.getByText("Venta")).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: "Nuevo embudo" }));
    fireEvent.change(screen.getByLabelText("Nombre"), {
      target: { value: "Registro" },
    });
    fireEvent.change(screen.getByLabelText("Plazo"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "share" }));
    fireEvent.click(screen.getByRole("button", { name: "view_item" }));
    fireEvent.click(screen.getByRole("button", { name: "Bajar share" }));
    fireEvent.click(screen.getByRole("button", { name: "Crear embudo" }));
    await waitFor(() =>
      expect(funnelsApi.createGoalFunnel).toHaveBeenCalledWith("g-app", {
        name: "Registro",
        steps: ["view_item", "share"],
        windowDays: 1,
      }),
    );

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Crear embudo" })).toBeNull(),
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Editar" })[0]);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Quitar purchase" })).toBeTruthy(),
    );
    expect(
      screen.queryByText(
        /Al cambiar los pasos o el plazo empieza una versión nueva/,
      ),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Quitar purchase" }));
    expect(
      screen.getByText(
        /Al cambiar los pasos o el plazo empieza una versión nueva/,
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() =>
      expect(funnelsApi.updateGoalFunnel).toHaveBeenCalled(),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull(),
    );

    fireEvent.click(screen.getAllByRole("button", { name: "Desactivar" })[0]);
    await waitFor(() =>
      expect(funnelsApi.updateGoalFunnel).toHaveBeenCalledWith(
        "g-app",
        "sale",
        expect.objectContaining({ active: false }),
      ),
    );
    await waitFor(() =>
      expect(statsApi.getGoalStats.mock.calls.length).toBeGreaterThan(1),
    );
  });

  it("un embudo sin recorridos nombra el primer paso, y uno inactivo sigue mostrando cifras", async () => {
    vi.mocked(funnelsApi.listGoalFunnels).mockResolvedValue([
      saleFunnel(),
      saleFunnel({
        id: "share-view",
        name: "Compartir",
        steps: ["share", "view_item"],
        active: false,
      }),
    ]);
    vi.mocked(statsApi.getGoalStats).mockResolvedValue(
      appStats({
        funnels: [
          saleResults({
            steps: [
              { name: "view_item", count: 0 },
              { name: "add_to_cart", count: 0 },
              { name: "begin_checkout", count: 0 },
              { name: "purchase", count: 0 },
            ],
            completed: 0,
            completedWithoutItem: 0,
            items: [],
          }),
          {
            id: "share-view",
            version: 1,
            steps: [
              { name: "share", count: 4 },
              { name: "view_item", count: 1 },
            ],
            completed: 1,
            completedWithoutItem: 1,
            items: [],
          },
        ],
      }),
    );
    renderGoalPage("g-app");
    await waitFor(() => expect(screen.getByText("Compartir")).toBeTruthy());
    expect(
      screen.getByText(
        "Aún no hay recorridos que empiecen por view_item en este periodo.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Inactivo")).toBeTruthy();
    expect(screen.getByText("4 (100 %)")).toBeTruthy();
    expect(screen.getByText(/1 \(25 %\) · se perdieron 3/)).toBeTruthy();
    expect(
      screen.queryByText("Elemento que inició los recorridos completados"),
    ).toBeNull();
  });

  it("si fallan las cifras de embudos, la definición sigue visible", async () => {
    vi.mocked(statsApi.getGoalStats).mockResolvedValue(
      appStats({ funnels: null }),
    );
    renderGoalPage("g-app");
    await waitFor(() => expect(screen.getByText("Venta")).toBeTruthy());
    expect(
      screen.getByText(/No se pudieron cargar los resultados de los embudos/),
    ).toBeTruthy();
    expect(screen.getByText("Eventos")).toBeTruthy();
  });

  it("Actualizar vuelve a pedir las definiciones", async () => {
    vi.mocked(statsApi.getGoalStats).mockResolvedValue(appStats());
    renderGoalPage("g-app");
    await waitFor(() => expect(screen.getByText("Venta")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Actualizar" }));
    await waitFor(() =>
      expect(funnelsApi.listGoalFunnels.mock.calls.length).toBeGreaterThan(1),
    );
  });

  it("un fallo de embudos no oculta el resto del reporte", async () => {
    vi.mocked(statsApi.getGoalStats).mockResolvedValue(appStats());
    vi.mocked(funnelsApi.listGoalFunnels).mockRejectedValue(
      new Error("No se pudieron cargar los embudos"),
    );
    renderGoalPage("g-app");
    await waitFor(() => expect(screen.getByText("Tienda")).toBeTruthy());
    expect(screen.getByText("Sesiones por fuente")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "No se pudieron cargar los embudos",
      ),
    );
    expect(screen.getByText("Eventos")).toBeTruthy();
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
