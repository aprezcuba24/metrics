import { HttpError } from "../lib/http.js";
import { newPublicKey, newSalt, newTenantId } from "../lib/ids.js";
import * as tenantsRepo from "../repositories/tenants.js";
import type {
  Tenant,
  TenantSettings,
  UpdateSettingsInput,
} from "../types/tenant.js";

export interface CreateTenantInput {
  email: string;
  name?: string;
}

export async function createTenant({
  email,
  name,
}: CreateTenantInput): Promise<Tenant> {
  const normalizedEmail = email.trim().toLowerCase();
  const tenant: Tenant = {
    tenantId: newTenantId(),
    name: name?.trim() || normalizedEmail.split("@")[0] || "Organización",
    ownerEmail: normalizedEmail,
    salt: newSalt(),
    publicKey: newPublicKey(),
    allowedOrigins: [],
    createdAt: new Date().toISOString(),
  };

  await tenantsRepo.putTenant(tenant);
  return tenant;
}

export async function getSettings(tenantId: string): Promise<TenantSettings> {
  const tenant = await tenantsRepo.getTenant(tenantId);
  if (!tenant) {
    throw new HttpError(404, "Tenant not found");
  }

  const { salt: _salt, ...settings } = tenant;
  return settings;
}

export async function updateSettings(
  tenantId: string,
  input: UpdateSettingsInput,
): Promise<TenantSettings> {
  const updated = await tenantsRepo.updateAllowedOrigins(
    tenantId,
    input.allowedOrigins,
  );
  if (!updated) {
    throw new HttpError(404, "Tenant not found");
  }

  const { salt: _salt, ...settings } = updated;
  return settings;
}

export async function getOrCreateLocalTenant(email: string): Promise<Tenant> {
  const normalizedEmail = email.trim().toLowerCase();
  const existingId = await tenantsRepo.getLocalUserTenantId(normalizedEmail);

  if (existingId) {
    const existing = await tenantsRepo.getTenant(existingId);
    if (existing) {
      return existing;
    }
  }

  const tenant = await createTenant({ email: normalizedEmail });
  await tenantsRepo.putLocalUserTenantId(normalizedEmail, tenant.tenantId);
  return tenant;
}
