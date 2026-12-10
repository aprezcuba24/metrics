import { z } from "zod";

export interface Tenant {
  tenantId: string;
  name: string;
  ownerEmail: string;
  salt: string;
  publicKey: string;
  allowedOrigins: string[];
  createdAt: string;
}

export type TenantSettings = Omit<Tenant, "salt">;

function parseOrigin(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

const originSchema = z
  .string()
  .trim()
  .refine((val) => parseOrigin(val) !== null, {
    message: "Origen inválido (usa http:// o https://)",
  })
  .transform((val) => parseOrigin(val)!);

export const updateSettingsSchema = z.object({
  allowedOrigins: z
    .array(originSchema)
    .max(50, "Máximo 50 orígenes permitidos")
    .transform((origins) => Array.from(new Set(origins))),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
