import { beforeEach, describe, expect, it, vi } from "vitest";
import * as eventsRepo from "../../../backend/src/repositories/events.js";
import * as linksRepo from "../../../backend/src/repositories/links.js";
import * as tenantsRepo from "../../../backend/src/repositories/tenants.js";
import { resolveRedirect } from "../../../backend/src/services/redirect.js";
import type { Link } from "../../../backend/src/types/link.js";

vi.mock("../../../backend/src/repositories/links.js");
vi.mock("../../../backend/src/repositories/tenants.js");
vi.mock("../../../backend/src/repositories/events.js");

const groupLink: Link = {
  code: "AbCd1234",
  tenantId: "t-1",
  messageId: "m-1",
  channelId: "ch-1",
  goalId: "g-1",
  goalType: "whatsapp_group",
  targetUrl: "https://chat.whatsapp.com/grupo123",
  active: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("resolveRedirect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(tenantsRepo.getTenant).mockResolvedValue({
      tenantId: "t-1",
      name: "Org",
      ownerEmail: "a@b.com",
      salt: "sal-secreta",
      publicKey: "pk_1",
      allowedOrigins: [],
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    vi.mocked(eventsRepo.putLinkEvent).mockResolvedValue(undefined);
  });

  it("responde 404 si el código no existe", async () => {
    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue(null);

    await expect(
      resolveRedirect("noexiste", { ip: "1.2.3.4", userAgent: "Mozilla/5.0" }),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(eventsRepo.putLinkEvent).not.toHaveBeenCalled();
  });

  it("responde 404 si el enlace es de tipo app", async () => {
    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue({
      ...groupLink,
      goalType: "app",
      targetUrl: "https://miapp.com",
    });

    await expect(
      resolveRedirect("AbCd1234", { ip: "1.2.3.4", userAgent: "Mozilla/5.0" }),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(eventsRepo.putLinkEvent).not.toHaveBeenCalled();
  });

  it("registra un clic para navegador normal y devuelve targetUrl", async () => {
    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue(groupLink);

    const url = await resolveRedirect("AbCd1234", {
      ip: "203.0.113.5",
      userAgent: "Mozilla/5.0 Chrome/120",
    });

    expect(url).toBe("https://chat.whatsapp.com/grupo123");
    expect(eventsRepo.putLinkEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "click",
        tenantId: "t-1",
        code: "AbCd1234",
        active: true,
        userAgent: "Mozilla/5.0 Chrome/120",
      }),
    );
    const saved = vi.mocked(eventsRepo.putLinkEvent).mock.calls[0]![0];
    expect(JSON.stringify(saved)).not.toContain("203.0.113.5");
    expect(saved.expiresAt).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it("registra una vista previa si es un bot", async () => {
    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue(groupLink);

    await resolveRedirect("AbCd1234", {
      ip: "203.0.113.5",
      userAgent: "facebookexternalhit/1.1",
    });

    expect(eventsRepo.putLinkEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "preview",
        code: "AbCd1234",
      }),
    );
  });

  it("redirige y registra con active: false si el enlace está inactivo", async () => {
    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue({
      ...groupLink,
      active: false,
    });

    const url = await resolveRedirect("AbCd1234", {
      ip: "203.0.113.5",
      userAgent: "Mozilla/5.0 Chrome/120",
    });

    expect(url).toBe("https://chat.whatsapp.com/grupo123");
    expect(eventsRepo.putLinkEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "click",
        active: false,
      }),
    );
  });

  it("devuelve targetUrl aunque falle el registro del evento", async () => {
    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue(groupLink);
    vi.mocked(eventsRepo.putLinkEvent).mockRejectedValue(
      new Error("DynamoDB down"),
    );
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const url = await resolveRedirect("AbCd1234", {
      ip: "203.0.113.5",
      userAgent: "Mozilla/5.0 Chrome/120",
    });

    expect(url).toBe("https://chat.whatsapp.com/grupo123");
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
