import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../../../backend/src/lib/http.js";
import * as channelsRepo from "../../../backend/src/repositories/channels.js";
import * as messagesRepo from "../../../backend/src/repositories/messages.js";
import {
  createTenantChannel,
  deleteTenantChannel,
  getTenantChannel,
  updateTenantChannel,
} from "../../../backend/src/services/channels.js";

vi.mock("../../../backend/src/repositories/channels.js");
vi.mock("../../../backend/src/repositories/messages.js");

const baseChannel = {
  id: "ch-1",
  tenantId: "t-1",
  name: "Facebook",
  network: "facebook" as const,
  audienceSize: 1000,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("channels service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("crea un canal con id y tenantId", async () => {
    const created = await createTenantChannel("t-1", {
      name: "Instagram",
      network: "instagram",
      audienceSize: 500,
    });
    expect(created.tenantId).toBe("t-1");
    expect(created.id).toBeTruthy();
    expect(channelsRepo.putChannel).toHaveBeenCalledWith(created);
  });

  it("lanza 404 si el canal no existe", async () => {
    vi.mocked(channelsRepo.getChannel).mockResolvedValue(null);
    await expect(getTenantChannel("t-1", "nope")).rejects.toMatchObject({
      statusCode: 404,
    });
    await expect(
      updateTenantChannel("t-1", "nope", {
        name: "X",
        network: "x",
        audienceSize: 10,
      }),
    ).rejects.toBeInstanceOf(HttpError);
  });

  it("lanza 409 al borrar un canal en uso por un mensaje", async () => {
    vi.mocked(channelsRepo.getChannel).mockResolvedValue(baseChannel);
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

    await expect(deleteTenantChannel("t-1", "ch-1")).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(channelsRepo.deleteChannel).not.toHaveBeenCalled();
  });

  it("borra el canal si ningún mensaje lo referencia", async () => {
    vi.mocked(channelsRepo.getChannel).mockResolvedValue(baseChannel);
    vi.mocked(messagesRepo.listMessages).mockResolvedValue([]);

    await deleteTenantChannel("t-1", "ch-1");
    expect(channelsRepo.deleteChannel).toHaveBeenCalledWith("t-1", "ch-1");
  });
});
