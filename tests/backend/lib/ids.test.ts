import { describe, expect, it } from "vitest";
import {
  newLinkCode,
  newPublicKey,
  newSalt,
  newTenantId,
} from "../../../backend/src/lib/ids.js";

describe("ids", () => {
  it("genera tenantId único con formato UUID", () => {
    const a = newTenantId();
    const b = newTenantId();
    expect(a).not.toBe(b);
    expect(a).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it("genera sal de 32 bytes en hexadecimal (64 caracteres)", () => {
    const salt = newSalt();
    expect(salt).toMatch(/^[0-9a-f]{64}$/);
  });

  it("genera clave pública con prefijo pk_", () => {
    const pk = newPublicKey();
    expect(pk).toMatch(/^pk_[A-Za-z0-9_-]{32}$/);
  });

  it("genera código de enlace base62 de 8 caracteres", () => {
    const a = newLinkCode();
    const b = newLinkCode();
    expect(a).toMatch(/^[0-9A-Za-z]{8}$/);
    expect(b).toMatch(/^[0-9A-Za-z]{8}$/);
    expect(a).not.toBe(b);
  });
});
