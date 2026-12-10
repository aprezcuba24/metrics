import { beforeEach, describe, expect, it, vi } from "vitest";
import * as channelsRepo from "../../../backend/src/repositories/channels.js";
import * as goalsRepo from "../../../backend/src/repositories/goals.js";
import * as messagesRepo from "../../../backend/src/repositories/messages.js";
import {
  createTenantMessage,
  getTenantMessage,
  updateTenantMessage,
} from "../../../backend/src/services/messages.js";

vi.mock("../../../backend/src/repositories/channels.js");
vi.mock("../../../backend/src/repositories/goals.js");
vi.mock("../../../backend/src/repositories/messages.js");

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

  it("crea un mensaje si canales y objetivos existen", async () => {
    const created = await createTenantMessage("t-1", {
      title: "Lanzamiento",
      text: "Nuevo grupo",
      channelIds: ["ch-1"],
      goalIds: ["g-1"],
    });
    expect(created.channelIds).toEqual(["ch-1"]);
    expect(created.goalIds).toEqual(["g-1"]);
    expect(messagesRepo.putMessage).toHaveBeenCalledWith(created);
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
