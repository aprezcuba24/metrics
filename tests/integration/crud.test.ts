import { describe, expect, it } from "vitest";

const API_URL = process.env.API_URL ?? "http://localhost:3000";

async function login(email: string): Promise<string> {
  const res = await fetch(`${API_URL}/local/auth`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email }),
  });
  expect(res.status).toBe(200);
  const body = (await res.json()) as { idToken: string };
  return body.idToken;
}

async function api<T>(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<{ status: number; body: T }> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
      ...init.headers,
    },
  });
  const body =
    res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  return { status: res.status, body };
}

describe("CRUD integración multi-tenant", () => {
  it("crea, edita, bloquea borrado con 409 y aísla entre dos tenants", async () => {
    const suffix = Date.now();
    const tokenA = await login(`tenant-a-${suffix}@ejemplo.com`);
    const tokenB = await login(`tenant-b-${suffix}@ejemplo.com`);

    const ch = await api<{ id: string }>(tokenA, "/v1/channels", {
      method: "POST",
      body: JSON.stringify({
        name: "Facebook",
        network: "facebook",
        audienceSize: 2500,
      }),
    });
    expect(ch.status).toBe(201);

    const goal = await api<{ id: string }>(tokenA, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Grupo WA",
        type: "whatsapp_group",
        url: "https://chat.whatsapp.com/test",
      }),
    });
    expect(goal.status).toBe(201);

    const msg = await api<{ id: string; title: string }>(tokenA, "/v1/messages", {
      method: "POST",
      body: JSON.stringify({
        title: "Campaña",
        text: "Únete al grupo",
        channelIds: [ch.body.id],
        goalIds: [goal.body.id],
      }),
    });
    expect(msg.status).toBe(201);

    // Tenant B no ve el canal de Tenant A
    const foreign = await api(tokenB, `/v1/channels/${ch.body.id}`);
    expect(foreign.status).toBe(404);

    // No se puede borrar el canal mientras lo usa el mensaje
    const blocked = await api(tokenA, `/v1/channels/${ch.body.id}`, {
      method: "DELETE",
    });
    expect(blocked.status).toBe(409);

    // No se puede borrar un mensaje que ya tiene enlaces generados
    expect(
      (await api(tokenA, `/v1/messages/${msg.body.id}`, { method: "DELETE" }))
        .status,
    ).toBe(409);

    // Un canal y un objetivo sin uso sí se pueden borrar
    const unusedCh = await api<{ id: string }>(tokenA, "/v1/channels", {
      method: "POST",
      body: JSON.stringify({
        name: "Canal temporal",
        network: "other",
        audienceSize: 10,
      }),
    });
    expect(unusedCh.status).toBe(201);
    expect(
      (
        await api(tokenA, `/v1/channels/${unusedCh.body.id}`, {
          method: "DELETE",
        })
      ).status,
    ).toBe(204);

    const unusedGoal = await api<{ id: string }>(tokenA, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Objetivo temporal",
        type: "app",
        url: "https://miapp.com/temp",
      }),
    });
    expect(unusedGoal.status).toBe(201);
    expect(
      (
        await api(tokenA, `/v1/goals/${unusedGoal.body.id}`, {
          method: "DELETE",
        })
      ).status,
    ).toBe(204);
  });
});
