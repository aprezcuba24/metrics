import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../../../backend/src/lib/http.js";
import * as tenantsRepo from "../../../backend/src/repositories/tenants.js";
import {
  createTenant,
  getSettings,
  updateSettings,
} from "../../../backend/src/services/tenants.js";

vi.mock("../../../backend/src/repositories/tenants.js");

describe("services/tenants", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("crea un tenant con sal y clave pública y lo guarda en el repositorio", async () => {
    vi.mocked(tenantsRepo.putTenant).mockResolvedValue();

    const tenant = await createTenant({ email: "Ana@Ejemplo.com " });

    expect(tenant.ownerEmail).toBe("ana@ejemplo.com");
    expect(tenant.name).toBe("ana");
    expect(tenant.publicKey.startsWith("pk_")).toBe(true);
    expect(tenant.salt).toHaveLength(64);
    expect(tenantsRepo.putTenant).toHaveBeenCalledWith(tenant);
  });

  it("getSettings devuelve el tenant sin la sal", async () => {
    vi.mocked(tenantsRepo.getTenant).mockResolvedValue({
      tenantId: "t-1",
      name: "ana",
      ownerEmail: "ana@ejemplo.com",
      salt: "secreto",
      publicKey: "pk_123",
      allowedOrigins: [],
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const settings = await getSettings("t-1");

    expect(settings.tenantId).toBe("t-1");
    expect(settings.publicKey).toBe("pk_123");
    expect("salt" in settings).toBe(false);
  });

  it("getSettings lanza 404 si el tenant no existe", async () => {
    vi.mocked(tenantsRepo.getTenant).mockResolvedValue(null);

    await expect(getSettings("missing")).rejects.toThrowError(HttpError);
  });

  it("updateSettings actualiza allowedOrigins y devuelve el tenant sin la sal", async () => {
    vi.mocked(tenantsRepo.updateAllowedOrigins).mockResolvedValue({
      tenantId: "t-1",
      name: "ana",
      ownerEmail: "ana@ejemplo.com",
      salt: "secreto",
      publicKey: "pk_123",
      allowedOrigins: ["https://miapp.com"],
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const settings = await updateSettings("t-1", {
      allowedOrigins: ["https://miapp.com"],
    });

    expect(settings.allowedOrigins).toEqual(["https://miapp.com"]);
    expect("salt" in settings).toBe(false);
  });
});
