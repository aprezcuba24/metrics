import { describe, expect, it } from "vitest";
import {
  LOCAL_JWT_AUDIENCE,
  LOCAL_JWT_ISSUER,
  signLocalJwt,
} from "../../../backend/src/lib/localJwt.js";

describe("signLocalJwt", () => {
  it("genera un JWT sin firmar con los claims esperados", () => {
    const token = signLocalJwt({
      email: "ana@ejemplo.com",
      tenantId: "t-1",
    });

    const parts = token.split(".");
    expect(parts).toHaveLength(3);
    expect(parts[2]).toBe("");

    const header = JSON.parse(
      Buffer.from(parts[0], "base64url").toString("utf8"),
    ) as Record<string, unknown>;
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8"),
    ) as Record<string, unknown>;

    expect(header).toEqual({ alg: "none", typ: "JWT" });
    expect(payload.iss).toBe(LOCAL_JWT_ISSUER);
    expect(payload.aud).toBe(LOCAL_JWT_AUDIENCE);
    expect(payload.email).toBe("ana@ejemplo.com");
    expect(payload["custom:tenantId"]).toBe("t-1");
    expect(typeof payload.exp).toBe("number");
  });
});
