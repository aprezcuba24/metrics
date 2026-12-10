import { randomBytes, randomUUID } from "node:crypto";

export function newTenantId(): string {
  return randomUUID();
}

export function newEntityId(): string {
  return randomUUID();
}

export function newSalt(): string {
  return randomBytes(32).toString("hex");
}

export function newPublicKey(): string {
  return `pk_${randomBytes(24).toString("base64url")}`;
}
