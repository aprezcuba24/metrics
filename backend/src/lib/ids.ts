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
