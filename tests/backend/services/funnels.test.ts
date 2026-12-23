import { beforeEach, describe, expect, it, vi } from "vitest";
import * as funnelsRepo from "../../../backend/src/repositories/funnels.js";
import * as goalsRepo from "../../../backend/src/repositories/goals.js";
import {
  beginFunnelBatchCache,
  createGoalFunnel,
  endFunnelBatchCache,
  listActiveFunnelsForSite,
  listGoalFunnels,
  updateGoalFunnel,
} from "../../../backend/src/services/funnels.js";
import type { Goal } from "../../../backend/src/types/goal.js";
import type { Funnel } from "../../../backend/src/types/funnel.js";

vi.mock("../../../backend/src/repositories/funnels.js");
vi.mock("../../../backend/src/repositories/goals.js");

const appGoal: Goal = {
  id: "g-app",
  tenantId: "t-1",
  name: "Tienda",
  type: "app",
  url: "https://tienda.example",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const groupGoal: Goal = {
  ...appGoal,
  id: "g-wa",
  name: "Grupo",
  type: "whatsapp_group",
  url: "https://chat.whatsapp.com/abc",
};

const storedSale: Funnel = {
  id: "sale",
  tenantId: "t-1",
  goalId: "g-app",
  name: "Venta editada",
  steps: ["view_item", "purchase"],
  windowDays: 7,
  active: true,
  version: 2,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
};

describe("funnels service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(appGoal);
    vi.mocked(funnelsRepo.listFunnels).mockResolvedValue([]);
    vi.mocked(funnelsRepo.getFunnel).mockResolvedValue(null);
  });

  it("devuelve la plantilla de venta aunque no esté guardada", async () => {
    const items = await listGoalFunnels("t-1", "g-app");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "sale",
      name: "Venta",
      active: true,
      version: 1,
      windowDays: 7,
    });
  });

  it("usa la plantilla guardada cuando se editó o se desactivó", async () => {
    vi.mocked(funnelsRepo.listFunnels).mockResolvedValue([
      { ...storedSale, active: false },
    ]);
    const items = await listGoalFunnels("t-1", "g-app");
    expect(items).toHaveLength(1);
    expect(items[0]?.name).toBe("Venta editada");
    expect(items[0]?.active).toBe(false);
  });

  it("lanza 404 si el objetivo no existe y 409 si no es app", async () => {
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(null);
    await expect(listGoalFunnels("t-1", "missing")).rejects.toMatchObject({
      statusCode: 404,
    });

    vi.mocked(goalsRepo.getGoal).mockResolvedValue(groupGoal);
    await expect(listGoalFunnels("t-1", "g-wa")).rejects.toMatchObject({
      statusCode: 409,
    });
  });

  it("crea un embudo mientras no se alcance el límite de 5", async () => {
    const created = await createGoalFunnel("t-1", "g-app", {
      name: "Registro",
      steps: ["view_item", "sign_up"],
      windowDays: 1,
    });
    expect(created.version).toBe(1);
    expect(created.active).toBe(true);
    expect(funnelsRepo.putFunnel).toHaveBeenCalledWith(created);
  });

  it("lanza 409 al crear un sexto embudo, incluida la plantilla", async () => {
    vi.mocked(funnelsRepo.listFunnels).mockResolvedValue(
      Array.from({ length: 4 }, (_, index) => ({
        id: `f-${index}`,
        tenantId: "t-1",
        goalId: "g-app",
        name: `Embudo ${index}`,
        steps: ["a", "b"],
        windowDays: 7 as const,
        active: false,
        version: 1,
        createdAt: `2026-01-0${index + 2}T00:00:00.000Z`,
        updatedAt: `2026-01-0${index + 2}T00:00:00.000Z`,
      })),
    );
    await expect(
      createGoalFunnel("t-1", "g-app", {
        name: "Extra",
        steps: ["a", "b"],
        windowDays: 7,
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(funnelsRepo.putFunnel).not.toHaveBeenCalled();
  });

  it("guarda la plantilla virtual al editarla y sube la versión si cambian pasos o plazo", async () => {
    const updated = await updateGoalFunnel("t-1", "g-app", "sale", {
      name: "Venta",
      steps: ["view_item", "purchase"],
      windowDays: 7,
      active: true,
    });
    expect(updated.version).toBe(2);
    expect(funnelsRepo.putFunnel).toHaveBeenCalledWith(
      expect.objectContaining({ id: "sale", version: 2 }),
    );
  });

  it("no sube la versión al renombrar o desactivar", async () => {
    vi.mocked(funnelsRepo.getFunnel).mockResolvedValue(storedSale);
    vi.mocked(funnelsRepo.updateFunnel).mockImplementation(
      async (funnel) => funnel,
    );

    const renamed = await updateGoalFunnel("t-1", "g-app", "sale", {
      name: "Compra",
      steps: storedSale.steps,
      windowDays: storedSale.windowDays,
      active: false,
    });
    expect(renamed.version).toBe(2);
    expect(renamed.active).toBe(false);
    expect(funnelsRepo.updateFunnel).toHaveBeenCalledWith(
      expect.objectContaining({ version: 2, name: "Compra" }),
      storedSale.updatedAt,
    );
  });

  it("sube la versión al cambiar el plazo de un embudo guardado", async () => {
    vi.mocked(funnelsRepo.getFunnel).mockResolvedValue(storedSale);
    vi.mocked(funnelsRepo.updateFunnel).mockImplementation(
      async (funnel) => funnel,
    );

    const updated = await updateGoalFunnel("t-1", "g-app", "sale", {
      name: storedSale.name,
      steps: storedSale.steps,
      windowDays: 30,
      active: true,
    });
    expect(updated.version).toBe(3);
  });

  it("lanza 404 si el embudo no existe y 409 si cambió al guardar", async () => {
    await expect(
      updateGoalFunnel("t-1", "g-app", "missing", {
        name: "X",
        steps: ["a", "b"],
        windowDays: 7,
        active: true,
      }),
    ).rejects.toMatchObject({ statusCode: 404 });

    vi.mocked(funnelsRepo.getFunnel).mockResolvedValue(storedSale);
    vi.mocked(funnelsRepo.isConditionalCheckFailed).mockReturnValue(true);
    vi.mocked(funnelsRepo.updateFunnel).mockRejectedValue(
      Object.assign(new Error("conflict"), {
        name: "ConditionalCheckFailedException",
      }),
    );
    await expect(
      updateGoalFunnel("t-1", "g-app", "sale", {
        name: storedSale.name,
        steps: storedSale.steps,
        windowDays: 7,
        active: true,
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe("listActiveFunnelsForSite", () => {
  const otherApp: Goal = {
    ...appGoal,
    id: "g-other",
    name: "Otra tienda",
    url: "https://tienda.example/otra",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    endFunnelBatchCache();
    vi.mocked(goalsRepo.listGoals).mockResolvedValue([
      appGoal,
      otherApp,
      groupGoal,
    ]);
    vi.mocked(funnelsRepo.listFunnels).mockResolvedValue([]);
  });

  it("incluye la plantilla virtual y omite embudos desactivados", async () => {
    vi.mocked(funnelsRepo.listFunnels).mockImplementation(
      async (_tenantId, goalId) =>
        goalId === "g-app" ? [{ ...storedSale, active: false }] : [],
    );

    const byGoal = await listActiveFunnelsForSite("t-1", "goal:g-app");
    expect(byGoal).toEqual([]);

    const byOrigin = await listActiveFunnelsForSite(
      "t-1",
      "origin:https://tienda.example",
    );
    expect(byOrigin.map((funnel) => funnel.goalId)).toEqual(["g-other"]);
    expect(byOrigin[0]).toMatchObject({ id: "sale", version: 1, active: true });
  });

  it("un origen compartido devuelve los embudos de ambos objetivos", async () => {
    const funnels = await listActiveFunnelsForSite(
      "t-1",
      "origin:https://tienda.example",
    );
    expect(funnels.map((funnel) => funnel.goalId).sort()).toEqual([
      "g-app",
      "g-other",
    ]);
  });

  it("sin sitio no busca embudos", async () => {
    expect(await listActiveFunnelsForSite("t-1", "unknown")).toEqual([]);
    expect(goalsRepo.listGoals).not.toHaveBeenCalled();
  });

  it("en un lote lee los objetivos una sola vez", async () => {
    beginFunnelBatchCache();
    await listActiveFunnelsForSite("t-1", "goal:g-app");
    await listActiveFunnelsForSite("t-1", "goal:g-app");
    endFunnelBatchCache();
    expect(goalsRepo.listGoals).toHaveBeenCalledTimes(1);
    expect(funnelsRepo.listFunnels).toHaveBeenCalledTimes(1);
  });
});

