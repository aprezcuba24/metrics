import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../../../backend/src/lib/http.js";
import * as eventsRepo from "../../../backend/src/repositories/events.js";
import * as goalsRepo from "../../../backend/src/repositories/goals.js";
import * as linksRepo from "../../../backend/src/repositories/links.js";
import * as tenantsRepo from "../../../backend/src/repositories/tenants.js";
import { ingestEvent } from "../../../backend/src/services/events.js";

vi.mock("../../../backend/src/repositories/events.js");
vi.mock("../../../backend/src/repositories/goals.js");
vi.mock("../../../backend/src/repositories/links.js");
vi.mock("../../../backend/src/repositories/tenants.js");

const appGoal = {
  id: "g-1",
  tenantId: "t-1",
  name: "Mi app",
  type: "app" as const,
  url: "https://miapp.com",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const tenant = {
  tenantId: "t-1",
  name: "Org",
  ownerEmail: "org@ejemplo.com",
  salt: "salt",
  publicKey: "pk_valid",
  allowedOrigins: ["https://miapp.com"],
  createdAt: "2026-01-01T00:00:00.000Z",
};

const appLink = {
  code: "abc123",
  tenantId: "t-1",
  messageId: "m-1",
  channelId: "c-1",
  goalId: "g-1",
  goalType: "app" as const,
  targetUrl: "https://miapp.com",
  active: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("services/events", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(tenantsRepo.getTenantIdByPublicKey).mockResolvedValue("t-1");
    vi.mocked(tenantsRepo.getTenant).mockResolvedValue(tenant);
    vi.mocked(goalsRepo.listGoals).mockResolvedValue([appGoal]);
  });

  it("rechaza con 401 si falta la clave pública o no existe", async () => {
    await expect(
      ingestEvent(
        { publicKey: undefined, userAgent: "UA" },
        { type: "visit", code: "abc123", visitorId: "v-1" },
      ),
    ).rejects.toMatchObject({ statusCode: 401 });

    vi.mocked(tenantsRepo.getTenantIdByPublicKey).mockResolvedValue(null);
    await expect(
      ingestEvent(
        { publicKey: "pk_unknown", userAgent: "UA" },
        { type: "visit", code: "abc123", visitorId: "v-1" },
      ),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("rechaza con 403 si Origin no está en allowedOrigins y acepta sin Origin", async () => {
    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue(appLink);
    vi.mocked(eventsRepo.putVisitWithAttribution).mockResolvedValue();

    await expect(
      ingestEvent(
        {
          publicKey: "pk_valid",
          origin: "https://otro.com",
          userAgent: "UA",
        },
        { type: "visit", code: "abc123", visitorId: "v-1" },
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    const mobileResult = await ingestEvent(
      { publicKey: "pk_valid", userAgent: "MobileApp/1.0" },
      { type: "visit", code: "abc123", visitorId: "v-1" },
    );
    expect(mobileResult).toEqual({ accepted: true, attributed: true });
  });

  it("rechaza con 404 si el code no existe, es de otro tenant o no es de tipo app", async () => {
    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue(null);
    await expect(
      ingestEvent(
        { publicKey: "pk_valid", origin: "https://miapp.com", userAgent: "UA" },
        { type: "visit", code: "missing", visitorId: "v-1" },
      ),
    ).rejects.toThrowError(HttpError);

    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue({
      ...appLink,
      tenantId: "t-other",
    });
    await expect(
      ingestEvent(
        { publicKey: "pk_valid", origin: "https://miapp.com", userAgent: "UA" },
        { type: "visit", code: "abc123", visitorId: "v-1" },
      ),
    ).rejects.toMatchObject({ statusCode: 404 });

    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue({
      ...appLink,
      goalType: "telegram",
    });
    await expect(
      ingestEvent(
        { publicKey: "pk_valid", origin: "https://miapp.com", userAgent: "UA" },
        { type: "visit", code: "abc123", visitorId: "v-1" },
      ),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("registra visita y atribución en una transacción", async () => {
    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue(appLink);
    vi.mocked(eventsRepo.putVisitWithAttribution).mockResolvedValue();

    const result = await ingestEvent(
      { publicKey: "pk_valid", origin: "https://miapp.com", userAgent: "UA" },
      { type: "visit", code: "abc123", visitorId: "v-1" },
    );

    expect(result).toEqual({ accepted: true, attributed: true });
    expect(eventsRepo.putVisitWithAttribution).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "visit",
        tenantId: "t-1",
        code: "abc123",
        visitorId: "v-1",
      }),
      expect.objectContaining({
        tenantId: "t-1",
        visitorId: "v-1",
        code: "abc123",
      }),
    );
  });

  it("guarda conversión sin ATTR en el objetivo y atribuye si existe ATTR", async () => {
    vi.mocked(eventsRepo.getAttribution).mockResolvedValueOnce(null);
    vi.mocked(eventsRepo.putGoalEvent).mockResolvedValue("stored");
    const unattributed = await ingestEvent(
      { publicKey: "pk_valid", userAgent: "UA" },
      { type: "conversion", visitorId: "v-1", name: "signup" },
    );
    expect(unattributed).toEqual({ accepted: true, attributed: false });
    expect(eventsRepo.putGoalEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "conversion",
        visitorId: "v-1",
        name: "signup",
        siteKey: "unknown",
      }),
    );
    expect(vi.mocked(eventsRepo.putGoalEvent).mock.calls[0]).toHaveLength(1);

    vi.mocked(eventsRepo.getAttribution).mockResolvedValueOnce({
      tenantId: "t-1",
      visitorId: "v-1",
      code: "abc123",
      messageId: "m-1",
      channelId: "c-1",
      goalId: "g-1",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const attributed = await ingestEvent(
      { publicKey: "pk_valid", userAgent: "UA" },
      { type: "conversion", visitorId: "v-1", name: "purchase", value: 49.5 },
    );
    expect(attributed).toEqual({ accepted: true, attributed: true });
    expect(eventsRepo.putGoalEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: "conversion",
        visitorId: "v-1",
        name: "purchase",
        value: 49.5,
        siteKey: "goal:g-1",
      }),
      expect.objectContaining({
        type: "conversion",
        code: "abc123",
        visitorId: "v-1",
        name: "purchase",
        value: 49.5,
      }),
    );
  });

  it("guarda un evento genérico aunque no haya atribución", async () => {
    vi.mocked(eventsRepo.getAttribution).mockResolvedValue(null);
    vi.mocked(eventsRepo.putGoalEvent).mockResolvedValue("stored");

    const result = await ingestEvent(
      { publicKey: "pk_valid", userAgent: "UA" },
      {
        type: "event",
        visitorId: "v-1",
        name: "share",
        site: "g-1",
        item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" },
        method: "whatsapp",
      },
    );

    expect(result).toEqual({ accepted: true, attributed: false });
    expect(eventsRepo.putGoalEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "event",
        name: "share",
        siteKey: "goal:g-1",
        method: "whatsapp",
        item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" },
      }),
    );
  });

  it("usa el objetivo del mensaje si la conversión atribuida no trae sitio", async () => {
    vi.mocked(eventsRepo.getAttribution).mockResolvedValue({
      tenantId: "t-1",
      visitorId: "v-1",
      code: "abc123",
      messageId: "m-1",
      channelId: "c-1",
      goalId: "g-1",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    vi.mocked(eventsRepo.putGoalEvent).mockResolvedValue("stored");

    await ingestEvent(
      { publicKey: "pk_valid", userAgent: "UA" },
      { type: "conversion", visitorId: "v-1", name: "purchase" },
    );

    expect(eventsRepo.putGoalEvent).toHaveBeenCalledWith(
      expect.objectContaining({ siteKey: "goal:g-1" }),
      expect.anything(),
    );
  });

  it("rechaza site inválido en una conversión y acepta un duplicado con 202", async () => {
    await expect(
      ingestEvent(
        { publicKey: "pk_valid", userAgent: "UA" },
        { type: "conversion", visitorId: "v-1", name: "purchase", site: "nope" },
      ),
    ).rejects.toMatchObject({ statusCode: 400 });

    vi.mocked(eventsRepo.getAttribution).mockResolvedValue({
      tenantId: "t-1",
      visitorId: "v-1",
      code: "abc123",
      messageId: "m-1",
      channelId: "c-1",
      goalId: "g-1",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    vi.mocked(eventsRepo.putGoalEvent).mockResolvedValue("duplicate");

    const duplicated = await ingestEvent(
      { publicKey: "pk_valid", userAgent: "UA" },
      {
        type: "conversion",
        visitorId: "v-1",
        name: "purchase",
        orderId: "ord-1",
      },
    );
    expect(duplicated).toEqual({ accepted: true, attributed: false });
  });

  it("WebView local con site atribuye el sitio del objetivo", async () => {
    vi.mocked(tenantsRepo.getTenant).mockResolvedValue({
      ...tenant,
      allowedOrigins: ["https://localhost"],
    });
    vi.mocked(eventsRepo.getAttribution).mockResolvedValue(null);
    vi.mocked(eventsRepo.putGoalEvent).mockResolvedValue("stored");

    await ingestEvent(
      { publicKey: "pk_valid", origin: "https://localhost", userAgent: "UA" },
      { type: "event", visitorId: "v-1", name: "view_item", site: "g-1" },
    );

    expect(eventsRepo.putGoalEvent).toHaveBeenCalledWith(
      expect.objectContaining({ siteKey: "goal:g-1" }),
    );
  });
});


describe("services/events: path y entry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(tenantsRepo.getTenantIdByPublicKey).mockResolvedValue("t-1");
    vi.mocked(tenantsRepo.getTenant).mockResolvedValue(tenant);
    vi.mocked(goalsRepo.listGoals).mockResolvedValue([appGoal]);
  });

  it("guarda el path normalizado en la visita (sin mt) y tolera rutas inválidas", async () => {
    vi.mocked(linksRepo.getLinkByCode).mockResolvedValue(appLink);
    vi.mocked(eventsRepo.putVisitWithAttribution).mockResolvedValue();

    await ingestEvent(
      { publicKey: "pk_valid", userAgent: "UA" },
      {
        type: "visit",
        code: "abc123",
        visitorId: "v-1",
        path: "/producto?id=5&mt=abc123#frag",
      },
    );
    expect(eventsRepo.putVisitWithAttribution).toHaveBeenLastCalledWith(
      expect.objectContaining({ path: "/producto?id=5" }),
      expect.anything(),
    );

    const result = await ingestEvent(
      { publicKey: "pk_valid", userAgent: "UA" },
      { type: "visit", code: "abc123", visitorId: "v-1", path: "http://malo" },
    );
    expect(result).toEqual({ accepted: true, attributed: true });
    const lastEvent = vi.mocked(eventsRepo.putVisitWithAttribution).mock
      .calls.at(-1)?.[0];
    expect(lastEvent).not.toHaveProperty("path");
  });

  it("guarda entry sin requerir code y descarta rutas inválidas con 202", async () => {
    vi.mocked(eventsRepo.putEntry).mockResolvedValue();

    const ok = await ingestEvent(
      { publicKey: "pk_valid", origin: "https://miapp.com", userAgent: "UA" },
      { type: "entry", visitorId: "v-1", path: "/blog/receta?mt=x", viaMessage: true },
    );
    expect(ok).toEqual({ accepted: true, attributed: false });
    expect(eventsRepo.putEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "entry",
        tenantId: "t-1",
        path: "/blog/receta",
        viaMessage: true,
        siteKey: "goal:g-1",
        source: "message",
      }),
    );
    const saved = vi.mocked(eventsRepo.putEntry).mock.calls[0]?.[0];
    expect(saved).not.toHaveProperty("referrer");

    vi.mocked(eventsRepo.putEntry).mockClear();
    await ingestEvent(
      { publicKey: "pk_valid", userAgent: "UA" },
      { type: "entry", visitorId: "v-1", path: "sin-barra" },
    );
    expect(eventsRepo.putEntry).not.toHaveBeenCalled();
  });

  it("entry con Origin ignora site del cuerpo y clasifica el referrer", async () => {
    vi.mocked(eventsRepo.putEntry).mockResolvedValue();

    await ingestEvent(
      { publicKey: "pk_valid", origin: "https://miapp.com", userAgent: "UA" },
      {
        type: "entry",
        visitorId: "v-1",
        path: "/",
        site: "otro-id",
        referrer: "https://www.google.com/",
      },
    );

    expect(eventsRepo.putEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        siteKey: "goal:g-1",
        source: "google",
        viaMessage: false,
      }),
    );
  });

  it("entry nativo usa site como objetivo app y rechaza site inválido", async () => {
    vi.mocked(eventsRepo.putEntry).mockResolvedValue();

    await ingestEvent(
      { publicKey: "pk_valid", userAgent: "UA" },
      { type: "entry", visitorId: "v-1", path: "/", site: "g-1" },
    );
    expect(eventsRepo.putEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        siteKey: "goal:g-1",
        source: "direct",
      }),
    );

    await expect(
      ingestEvent(
        { publicKey: "pk_valid", userAgent: "UA" },
        { type: "entry", visitorId: "v-1", path: "/", site: "nope" },
      ),
    ).rejects.toBeInstanceOf(HttpError);

    vi.mocked(eventsRepo.putEntry).mockClear();
    await ingestEvent(
      { publicKey: "pk_valid", userAgent: "UA" },
      { type: "entry", visitorId: "v-1", path: "/" },
    );
    expect(eventsRepo.putEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        siteKey: "unknown",
        source: "direct",
      }),
    );
  });

  it("entry respeta clave pública y Origin", async () => {
    await expect(
      ingestEvent(
        { publicKey: "pk_valid", origin: "https://otro.com", userAgent: "UA" },
        { type: "entry", visitorId: "v-1", path: "/" },
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
