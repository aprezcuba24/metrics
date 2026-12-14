import { z } from "zod";

export interface ApiKeyRecord {
  id: string;
  tenantId: string;
  name: string;
  prefix: string;
  keyHash: string;
  createdAt: string;
}

export interface ApiKeyView {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
}

export interface ApiKeyCreated extends ApiKeyView {
  secret: string;
}

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(80),
});

export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;

export const MAX_API_KEYS_PER_TENANT = 10;
