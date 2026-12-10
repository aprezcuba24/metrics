import { beforeEach, describe, expect, it, vi } from "vitest";
import * as linksRepo from "../../../backend/src/repositories/links.js";
import * as messagesRepo from "../../../backend/src/repositories/messages.js";
import {
  assertMessageHasNoLinks,
  buildLinkUrl,
  listMessageLinks,
  propagateGoalTarget,
  syncMessageLinks,
} from "../../../backend/src/services/links.js";
import type { Goal } from "../../../backend/src/types/goal.js";
import type { Link } from "../../../backend/src/types/link.js";
import type { Message } from "../../../backend/src/types/message.js";

vi.mock("../../../backend/src/repositories/links.js");
vi.mock("../../../backend/src/repositories/messages.js");

const groupGoal: Goal = {
  id: "g-wa",
  tenantId: "t-1",
  name: "Grupo WA",
  type: "whatsapp_group",
  url: "https://chat.whatsapp.com/abc",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const appGoal: Goal = {
  id: "g-app",
  tenantId: "t-1",
  name: "Mi App",
  type: "app",
  url: "https://miapp.com/promo",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const baseMessage: Message = {
  id: "m-1",
  tenantId: "t-1",
  title: "Lanzamiento",
  text: "Texto",
  publishedAt: null,
  channelIds: ["ch-1", "ch-2"],
  goalIds: ["g-wa", "g-app"],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("links service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("genera 4 enlaces para 2 canales y 2 objetivos", async () => {
    vi.mocked(linksRepo.listLinksByMessage).mockResolvedValue([]);
    vi.mocked(linksRepo.putLink).mockResolvedValue();

    const links = await syncMessageLinks("t-1", baseMessage, [
      groupGoal,
      appGoal,
    ]);

    expect(links).toHaveLength(4);
    expect(linksRepo.putLink).toHaveBeenCalledTimes(4);
    expect(links.every((l) => l.active)).toBe(true);
  });

  it("desactiva enlaces quitados y reactiva los que vuelven", async () => {
    const existing: Link[] = [
      {
        code: "CODE0001",
        tenantId: "t-1",
        messageId: "m-1",
        channelId: "ch-1",
        goalId: "g-wa",
        goalType: "whatsapp_group",
        targetUrl: groupGoal.url,
        active: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        code: "CODE0002",
        tenantId: "t-1",
        messageId: "m-1",
        channelId: "ch-2",
        goalId: "g-wa",
        goalType: "whatsapp_group",
        targetUrl: groupGoal.url,
        active: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ];
    vi.mocked(linksRepo.listLinksByMessage).mockResolvedValue(existing);
    vi.mocked(linksRepo.setLinkActive).mockResolvedValue();

    const edited: Message = {
      ...baseMessage,
      channelIds: ["ch-2"],
      goalIds: ["g-wa"],
    };

    const result = await syncMessageLinks("t-1", edited, [groupGoal]);

    expect(linksRepo.setLinkActive).toHaveBeenCalledWith(
      "t-1",
      "CODE0002",
      true,
      expect.any(String),
    );
    expect(linksRepo.setLinkActive).toHaveBeenCalledWith(
      "t-1",
      "CODE0001",
      false,
      expect.any(String),
    );
    expect(result.find((l) => l.code === "CODE0002")?.active).toBe(true);
    expect(result.find((l) => l.code === "CODE0001")?.active).toBe(false);
  });

  it("reintenta cuando el código choca", async () => {
    vi.mocked(linksRepo.listLinksByMessage).mockResolvedValue([]);
    const collision = new Error("Transaction cancelled");
    collision.name = "TransactionCanceledException";

    vi.mocked(linksRepo.putLink)
      .mockRejectedValueOnce(collision)
      .mockResolvedValueOnce();

    const singleMessage: Message = {
      ...baseMessage,
      channelIds: ["ch-1"],
      goalIds: ["g-wa"],
    };

    const links = await syncMessageLinks("t-1", singleMessage, [groupGoal]);

    expect(links).toHaveLength(1);
    expect(linksRepo.putLink).toHaveBeenCalledTimes(2);
  });

  it("construye URL corta para grupos y URL con mt para app (con y sin query previa)", () => {
    expect(
      buildLinkUrl(
        {
          code: "AbCd1234",
          goalType: "whatsapp_group",
          targetUrl: "https://chat.whatsapp.com/abc",
        },
        "https://api.ejemplo.com/",
      ),
    ).toBe("https://api.ejemplo.com/r/AbCd1234");

    expect(
      buildLinkUrl({
        code: "AbCd1234",
        goalType: "app",
        targetUrl: "https://miapp.com/promo",
      }),
    ).toBe("https://miapp.com/promo?mt=AbCd1234");

    expect(
      buildLinkUrl({
        code: "AbCd1234",
        goalType: "app",
        targetUrl: "https://miapp.com/promo?ref=home#top",
      }),
    ).toBe("https://miapp.com/promo?ref=home&mt=AbCd1234#top");
  });

  it("lista enlaces con kind y url y lanza 404 si el mensaje no existe", async () => {
    vi.mocked(messagesRepo.getMessage).mockResolvedValueOnce(null);
    await expect(listMessageLinks("t-1", "nope")).rejects.toMatchObject({
      statusCode: 404,
    });

    vi.mocked(messagesRepo.getMessage).mockResolvedValueOnce(baseMessage);
    vi.mocked(linksRepo.listLinksByMessage).mockResolvedValueOnce([
      {
        code: "APP12345",
        tenantId: "t-1",
        messageId: "m-1",
        channelId: "ch-1",
        goalId: "g-app",
        goalType: "app",
        targetUrl: appGoal.url,
        active: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    const views = await listMessageLinks("t-1", "m-1");
    expect(views[0]).toMatchObject({
      code: "APP12345",
      kind: "app",
      url: "https://miapp.com/promo?mt=APP12345",
    });
  });

  it("bloquea con 409 si el mensaje tiene enlaces", async () => {
    vi.mocked(linksRepo.listLinksByMessage).mockResolvedValue([
      {
        code: "CODE0001",
        tenantId: "t-1",
        messageId: "m-1",
        channelId: "ch-1",
        goalId: "g-wa",
        goalType: "whatsapp_group",
        targetUrl: groupGoal.url,
        active: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    await expect(assertMessageHasNoLinks("t-1", "m-1")).rejects.toMatchObject({
      statusCode: 409,
    });
  });

  it("propaga el cambio de targetUrl solo a los enlaces desactualizados", async () => {
    vi.mocked(linksRepo.listLinksByGoal).mockResolvedValue([
      {
        code: "OLD11111",
        tenantId: "t-1",
        messageId: "m-1",
        channelId: "ch-1",
        goalId: "g-wa",
        goalType: "whatsapp_group",
        targetUrl: "https://chat.whatsapp.com/old",
        active: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        code: "NEW22222",
        tenantId: "t-1",
        messageId: "m-2",
        channelId: "ch-1",
        goalId: "g-wa",
        goalType: "whatsapp_group",
        targetUrl: groupGoal.url,
        active: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    await propagateGoalTarget("t-1", groupGoal);

    expect(linksRepo.updateLinkTarget).toHaveBeenCalledTimes(1);
    expect(linksRepo.updateLinkTarget).toHaveBeenCalledWith(
      "t-1",
      "OLD11111",
      groupGoal.url,
      expect.any(String),
    );
  });
});
