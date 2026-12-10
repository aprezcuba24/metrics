import { beforeEach, describe, expect, it, vi } from "vitest";
import * as goalsRepo from "../../../backend/src/repositories/goals.js";
import * as messagesRepo from "../../../backend/src/repositories/messages.js";
import {
  createTenantGoal,
  deleteTenantGoal,
  getTenantGoal,
} from "../../../backend/src/services/goals.js";

vi.mock("../../../backend/src/repositories/goals.js");
vi.mock("../../../backend/src/repositories/messages.js");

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
});
