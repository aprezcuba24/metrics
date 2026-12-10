export interface TenantSettings {
  tenantId: string;
  name: string;
  ownerEmail: string;
  publicKey: string;
  allowedOrigins: string[];
  createdAt: string;
}
