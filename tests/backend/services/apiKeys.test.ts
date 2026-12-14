import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../../../backend/src/lib/http.js";
import { hashApiKey } from "../../../backend/src/lib/ids.js";
import * as apiKeysRepo from "../../../backend/src/repositories/apiKeys.js";
import {
  createTenantApiKey,
  listTenantApiKeys,
  resolveTenantIdByApiKey,
  revokeTenantApiKey,
} from "../../../backend/src/services/apiKeys.js";
import { MAX_API_KEYS_PER_TENANT } from "../../../backend/src/types/apiKey.js";

vi.mock("../../../backend/src/repositories/apiKeys.js");

describe("services/apiKeys", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("createTenantApiKey guarda el hash y devuelve el secreto una vez", async () => {
    vi.mocked(apiKeysRepo.listApiKeys).mockResolvedValue([]);
    vi.mocked(apiKeysRepo.putApiKey).mockResolvedValue();

    const created = await createTenantApiKey("t-1", { name: "Cursor" });

    expect(created.secret).toMatch(/^mk_/);
    expect(created.prefix).toBe(created.secret.slice(0, 11));
    expect(created).not.toHaveProperty("keyHash");
    expect(apiKeysRepo.putApiKey).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: "t-1",
        name: "Cursor",
        prefix: created.prefix,
        keyHash: hashApiKey(created.secret),
      }),
    );
  });

  it("createTenantApiKey lanza 409 al superar el máximo", async () => {
    vi.mocked(apiKeysRepo.listApiKeys).mockResolvedValue(
      Array.from({ length: MAX_API_KEYS_PER_TENANT }, (_, i) => ({
        id: `k-${i}`,
        tenantId: "t-1",
        name: `Key ${i}`,
        prefix: "mk_abcdef12",
        keyHash: `hash-${i}`,
        createdAt: "2026-01-01T00:00:00.000Z",
      })),
    );

    await expect(
      createTenantApiKey("t-1", { name: "Extra" }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("listTenantApiKeys no incluye el secreto ni el hash", async () => {
    vi.mocked(apiKeysRepo.listApiKeys).mockResolvedValue([
      {
        id: "k-1",
        tenantId: "t-1",
        name: "Cursor",
        prefix: "mk_abcdef12",
        keyHash: "secret-hash",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    const items = await listTenantApiKeys("t-1");
    expect(items).toEqual([
      {
        id: "k-1",
        name: "Cursor",
        prefix: "mk_abcdef12",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
  });

  it("revokeTenantApiKey borra el ítem y la búsqueda", async () => {
    vi.mocked(apiKeysRepo.getApiKey).mockResolvedValue({
      id: "k-1",
      tenantId: "t-1",
      name: "Cursor",
      prefix: "mk_abcdef12",
      keyHash: "hash-1",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    vi.mocked(apiKeysRepo.deleteApiKey).mockResolvedValue();

    await revokeTenantApiKey("t-1", "k-1");
    expect(apiKeysRepo.deleteApiKey).toHaveBeenCalledWith("t-1", "k-1", "hash-1");
  });

  it("resolveTenantIdByApiKey lanza 401 si la clave no existe", async () => {
    vi.mocked(apiKeysRepo.getTenantIdByApiKeyHash).mockResolvedValue(null);
    await expect(resolveTenantIdByApiKey("mk_unknown")).rejects.toBeInstanceOf(
      HttpError,
    );
  });
});
