import { describe, expect, it } from "vitest";

const API_URL = process.env.API_URL ?? "http://localhost:3000";

describe("auth integration", () => {
  it("GET /v1/settings sin token devuelve 401", async () => {
    const res = await fetch(`${API_URL}/v1/settings`);
    expect(res.status).toBe(401);
  });

  it("POST /local/auth seguido de GET /v1/settings devuelve el tenant sin sal", async () => {
    const email = `test-${Date.now()}@ejemplo.com`;

    const authRes = await fetch(`${API_URL}/local/auth`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    expect(authRes.status).toBe(200);

    const authBody = (await authRes.json()) as {
      idToken: string;
      email: string;
      tenantId: string;
    };
    expect(authBody.idToken).toBeTruthy();
    expect(authBody.email).toBe(email);

    const settingsRes = await fetch(`${API_URL}/v1/settings`, {
      headers: { authorization: `Bearer ${authBody.idToken}` },
    });
    expect(settingsRes.status).toBe(200);

    const settings = (await settingsRes.json()) as Record<string, unknown>;
    expect(settings.tenantId).toBe(authBody.tenantId);
    expect(settings.ownerEmail).toBe(email);
    expect(typeof settings.publicKey).toBe("string");
    expect("salt" in settings).toBe(false);
  });
});
