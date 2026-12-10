import { beforeEach, describe, expect, it, vi } from "vitest";
import * as channelsRepo from "../../../backend/src/repositories/channels.js";
import * as goalsRepo from "../../../backend/src/repositories/goals.js";
import * as messagesRepo from "../../../backend/src/repositories/messages.js";
import * as linksService from "../../../backend/src/services/links.js";
import {
  createTenantMessage,
  deleteTenantMessage,
  getTenantMessage,
  updateTenantMessage,
} from "../../../backend/src/services/messages.js";

vi.mock("../../../backend/src/repositories/channels.js");
vi.mock("../../../backend/src/repositories/goals.js");
vi.mock("../../../backend/src/repositories/messages.js");
vi.mock("../../../backend/src/services/links.js");

const channel = {
  id: "ch-1",
  tenantId: "t-1",
  name: "FB",
  network: "facebook" as const,
  audienceSize: 100,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const goal = {
  id: "g-1",
  tenantId: "t-1",
  name: "WA",
  type: "whatsapp_group" as const,
  url: "https://chat.whatsapp.com/abc",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("messages service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(channelsRepo.listChannels).mockResolvedValue([channel]);
    vi.mocked(goalsRepo.listGoals).mockResolvedValue([goal]);
  });

  it("crea un mensaje si canales y objetivos existen y sincroniza sus enlaces", async () => {
    const created = await createTenantMessage("t-1", {
      title: "Lanzamiento",
      text: "Nuevo grupo",
      channelIds: ["ch-1"],
      goalIds: ["g-1"],
    });
    expect(created.channelIds).toEqual(["ch-1"]);
    expect(created.goalIds).toEqual(["g-1"]);
    expect(messagesRepo.putMessage).toHaveBeenCalledWith(created);
    expect(linksService.syncMessageLinks).toHaveBeenCalledWith("t-1", created, [
      goal,
    ]);
  });

  it("sincroniza enlaces al actualizar un mensaje", async () => {
    const existing = {
      id: "m-1",
      tenantId: "t-1",
      title: "Viejo",
      text: "Texto",
      publishedAt: null,
      channelIds: ["ch-1"],
      goalIds: ["g-1"],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const updated = { ...existing, title: "Nuevo" };
    vi.mocked(messagesRepo.getMessage).mockResolvedValue(existing);
    vi.mocked(messagesRepo.updateMessage).mockResolvedValue(updated);

    const res = await updateTenantMessage("t-1", "m-1", {
      title: "Nuevo",
      text: "Texto",
      channelIds: ["ch-1"],
      goalIds: ["g-1"],
    });

    expect(res).toEqual(updated);
    expect(linksService.syncMessageLinks).toHaveBeenCalledWith("t-1", updated, [
      goal,
    ]);
  });

  it("bloquea el borrado con 409 si el mensaje tiene enlaces", async () => {
    vi.mocked(messagesRepo.getMessage).mockResolvedValue({
      id: "m-1",
      tenantId: "t-1",
      title: "Con enlaces",
      text: "Texto",
      publishedAt: null,
      channelIds: ["ch-1"],
      goalIds: ["g-1"],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    vi.mocked(linksService.assertMessageHasNoLinks).mockRejectedValue({
      statusCode: 409,
    });

    await expect(deleteTenantMessage("t-1", "m-1")).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(messagesRepo.deleteMessage).not.toHaveBeenCalled();
  });

  it("lanza 400 si algún canal no existe en el tenant", async () => {
    await expect(
      createTenantMessage("t-1", {
        title: "Lanzamiento",
        text: "Texto",
        channelIds: ["ch-otro"],
        goalIds: ["g-1"],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("lanza 400 si algún objetivo no existe en el tenant", async () => {
    await expect(
      createTenantMessage("t-1", {
        title: "Lanzamiento",
        text: "Texto",
        channelIds: ["ch-1"],
        goalIds: ["g-otro"],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("lanza 404 si el mensaje no existe", async () => {
    vi.mocked(messagesRepo.getMessage).mockResolvedValue(null);
    await expect(getTenantMessage("t-1", "nope")).rejects.toMatchObject({
      statusCode: 404,
    });
    await expect(
      updateTenantMessage("t-1", "nope", {
        title: "X",
        text: "Y",
        channelIds: ["ch-1"],
        goalIds: ["g-1"],
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
