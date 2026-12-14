import { HttpError, conflict, notFound } from "../lib/http.js";
import { hashApiKey, newApiKey, newEntityId } from "../lib/ids.js";
import * as apiKeysRepo from "../repositories/apiKeys.js";
import type {
  ApiKeyCreated,
  ApiKeyView,
  CreateApiKeyInput,
} from "../types/apiKey.js";
import { MAX_API_KEYS_PER_TENANT } from "../types/apiKey.js";

function toView(record: {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
}): ApiKeyView {
  return {
    id: record.id,
    name: record.name,
    prefix: record.prefix,
    createdAt: record.createdAt,
  };
}

export async function listTenantApiKeys(tenantId: string): Promise<ApiKeyView[]> {
  const items = await apiKeysRepo.listApiKeys(tenantId);
  return items.map(toView);
}

export async function createTenantApiKey(
  tenantId: string,
  input: CreateApiKeyInput,
): Promise<ApiKeyCreated> {
  const existing = await apiKeysRepo.listApiKeys(tenantId);
  if (existing.length >= MAX_API_KEYS_PER_TENANT) {
    throw conflict(`Máximo ${MAX_API_KEYS_PER_TENANT} claves de API por organización`);
  }

  const generated = newApiKey();
  const record = {
    id: newEntityId(),
    tenantId,
    name: input.name,
    prefix: generated.prefix,
    keyHash: generated.hash,
    createdAt: new Date().toISOString(),
  };
  await apiKeysRepo.putApiKey(record);

  return {
    ...toView(record),
    secret: generated.secret,
  };
}

export async function revokeTenantApiKey(
  tenantId: string,
  id: string,
): Promise<void> {
  const record = await apiKeysRepo.getApiKey(tenantId, id);
  if (!record) {
    throw notFound("Clave de API no encontrada");
  }
  await apiKeysRepo.deleteApiKey(tenantId, id, record.keyHash);
}

export async function resolveTenantIdByApiKey(
  secret: string,
): Promise<string> {
  const key = secret.trim();
  if (!key.startsWith("mk_") || key.length < 12) {
    throw new HttpError(401, "Unauthorized");
  }
  const tenantId = await apiKeysRepo.getTenantIdByApiKeyHash(hashApiKey(key));
  if (!tenantId) {
    throw new HttpError(401, "Unauthorized");
  }
  return tenantId;
}
