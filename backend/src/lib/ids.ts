import { createHash, randomBytes, randomUUID } from "node:crypto";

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

export interface GeneratedApiKey {
  secret: string;
  prefix: string;
  hash: string;
}

export function newApiKey(): GeneratedApiKey {
  const secret = `mk_${randomBytes(32).toString("base64url")}`;
  return {
    secret,
    prefix: secret.slice(0, 11),
    hash: hashApiKey(secret),
  };
}

export function hashApiKey(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

const BASE62_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export function newLinkCode(length = 8): string {
  const bytes = randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += BASE62_ALPHABET[bytes[i]! % BASE62_ALPHABET.length];
  }
  return code;
}
