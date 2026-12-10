export const META_SK = "META";

export function tenantPk(tenantId: string): string {
  return `TENANT#${tenantId}`;
}

export function localUserPk(email: string): string {
  return `LOCALUSER#${email.toLowerCase()}`;
}
