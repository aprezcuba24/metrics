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
