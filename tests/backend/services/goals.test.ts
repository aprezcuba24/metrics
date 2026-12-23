import { beforeEach, describe, expect, it, vi } from "vitest";
import * as goalsRepo from "../../../backend/src/repositories/goals.js";
import * as linksRepo from "../../../backend/src/repositories/links.js";
import * as messagesRepo from "../../../backend/src/repositories/messages.js";
import {
  createTenantGoal,
  deleteTenantGoal,
  getTenantGoal,
  updateTenantGoal,
} from "../../../backend/src/services/goals.js";

vi.mock("../../../backend/src/repositories/goals.js");
vi.mock("../../../backend/src/repositories/links.js");
vi.mock("../../../backend/src/repositories/messages.js");
vi.mock("../../../backend/src/repositories/funnels.js");

const baseGoal = {
  id: "g-1",
  tenantId: "t-1",
  name: "Grupo WA",
  type: "whatsapp_group" as const,
  url: "https://chat.whatsapp.com/abc",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("goals service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("crea un objetivo con id y tenantId", async () => {
    const created = await createTenantGoal("t-1", {
      name: "App",
      type: "app",
      url: "https://miapp.com",
    });
    expect(created.tenantId).toBe("t-1");
    expect(goalsRepo.putGoal).toHaveBeenCalledWith(created);
  });

  it("lanza 404 si el objetivo no existe", async () => {
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(null);
    await expect(getTenantGoal("t-1", "nope")).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("lanza 409 al borrar un objetivo en uso por un mensaje", async () => {
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(baseGoal);
    vi.mocked(messagesRepo.listMessages).mockResolvedValue([
      {
        id: "m-1",
        tenantId: "t-1",
        title: "Promo",
        text: "Texto",
        publishedAt: null,
        channelIds: ["ch-1"],
        goalIds: ["g-1"],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    await expect(deleteTenantGoal("t-1", "g-1")).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(goalsRepo.deleteGoal).not.toHaveBeenCalled();
  });

  it("borra el objetivo si ningún mensaje lo referencia", async () => {
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(baseGoal);
    vi.mocked(messagesRepo.listMessages).mockResolvedValue([]);

    await deleteTenantGoal("t-1", "g-1");
    expect(goalsRepo.deleteGoal).toHaveBeenCalledWith("t-1", "g-1");
  });

  it("lanza 409 al cambiar el tipo de un objetivo en uso", async () => {
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(baseGoal);
    vi.mocked(linksRepo.listLinksByGoal).mockResolvedValue([
      {
        code: "CODE0001",
        tenantId: "t-1",
        messageId: "m-1",
        channelId: "ch-1",
        goalId: "g-1",
        goalType: "whatsapp_group",
        targetUrl: baseGoal.url,
        active: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    await expect(
      updateTenantGoal("t-1", "g-1", {
        name: "Grupo WA",
        type: "app",
        url: "https://miapp.com",
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(goalsRepo.updateGoal).not.toHaveBeenCalled();
  });

  it("propaga el cambio de url del objetivo a sus enlaces", async () => {
    const newUrl = "https://chat.whatsapp.com/nuevo";
    vi.mocked(goalsRepo.getGoal).mockResolvedValue(baseGoal);
    vi.mocked(goalsRepo.updateGoal).mockResolvedValue({
      ...baseGoal,
      url: newUrl,
    });
    vi.mocked(linksRepo.listLinksByGoal).mockResolvedValue([
      {
        code: "CODE0001",
        tenantId: "t-1",
        messageId: "m-1",
        channelId: "ch-1",
        goalId: "g-1",
        goalType: "whatsapp_group",
        targetUrl: baseGoal.url,
        active: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    await updateTenantGoal("t-1", "g-1", {
      name: "Grupo WA",
      type: "whatsapp_group",
      url: newUrl,
    });

    expect(linksRepo.updateLinkTarget).toHaveBeenCalledWith(
      "t-1",
      "CODE0001",
      newUrl,
      expect.any(String),
    );
  });
});
