import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { describe, expect, it } from "vitest";
import { createDocClient } from "../../backend/src/lib/dynamo.js";
import { META_SK, linkLookupPk } from "../../backend/src/lib/keys.js";

const API_URL = process.env.API_URL ?? "http://localhost:3000";
const DYNAMODB_ENDPOINT =
  process.env.DYNAMODB_ENDPOINT ?? "http://localhost:8000";
const TABLE_NAME = process.env.TABLE_NAME ?? "metrics-local";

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

interface LinkView {
  code: string;
  channelId: string;
  goalId: string;
  goalType: string;
  targetUrl: string;
  active: boolean;
  kind: "short" | "app";
  url: string;
}

describe("Generación de enlaces (integración)", () => {
  it("crea enlaces con copia LINK#code / META, marca inactivos, propaga URL, bloquea 409 y aísla tenants", async () => {
    const suffix = Date.now();
    const tokenA = await login(`links-a-${suffix}@ejemplo.com`);
    const tokenB = await login(`links-b-${suffix}@ejemplo.com`);

    const ch1 = await api<{ id: string }>(tokenA, "/v1/channels", {
      method: "POST",
      body: JSON.stringify({
        name: "Facebook",
        network: "facebook",
        audienceSize: 1000,
      }),
    });
    const ch2 = await api<{ id: string }>(tokenA, "/v1/channels", {
      method: "POST",
      body: JSON.stringify({
        name: "Instagram",
        network: "instagram",
        audienceSize: 500,
      }),
    });
    const goalGroup = await api<{ id: string }>(tokenA, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Grupo WA",
        type: "whatsapp_group",
        url: "https://chat.whatsapp.com/inicial",
      }),
    });
    const goalApp = await api<{ id: string }>(tokenA, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Mi App",
        type: "app",
        url: "https://miapp.com/promo?src=bio",
      }),
    });

    const msg = await api<{ id: string }>(tokenA, "/v1/messages", {
      method: "POST",
      body: JSON.stringify({
        title: "Campaña enlaces",
        text: "Texto de prueba",
        channelIds: [ch1.body.id, ch2.body.id],
        goalIds: [goalGroup.body.id, goalApp.body.id],
      }),
    });
    expect(msg.status).toBe(201);

    const listed = await api<{ items: LinkView[] }>(
      tokenA,
      `/v1/messages/${msg.body.id}/links`,
    );
    expect(listed.status).toBe(200);
    expect(listed.body.items).toHaveLength(4);
    expect(listed.body.items.every((l) => l.active)).toBe(true);

    const shortLink = listed.body.items.find((l) => l.kind === "short")!;
    const appLink = listed.body.items.find((l) => l.kind === "app")!;
    const linkBase = process.env.LINK_BASE_URL ?? "http://localhost:3000";
    expect(shortLink.url).toBe(`${linkBase}/r/${shortLink.code}`);
    expect(appLink.url).toBe(
      `https://miapp.com/promo?src=bio&mt=${appLink.code}`,
    );

    // Verifica que existe la copia de búsqueda LINK#code / META en DynamoDB Local
    const doc = createDocClient(DYNAMODB_ENDPOINT);
    const lookup = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { PK: linkLookupPk(shortLink.code), SK: META_SK },
      }),
    );
    expect(lookup.Item).toMatchObject({
      code: shortLink.code,
      targetUrl: "https://chat.whatsapp.com/inicial",
      active: true,
    });

    // Aislamiento entre tenants
    const foreign = await api(tokenB, `/v1/messages/${msg.body.id}/links`);
    expect(foreign.status).toBe(404);

    // Quitar ch2 marca sus 2 enlaces como inactivos
    const edited = await api(tokenA, `/v1/messages/${msg.body.id}`, {
      method: "PUT",
      body: JSON.stringify({
        title: "Campaña enlaces",
        text: "Texto de prueba",
        channelIds: [ch1.body.id],
        goalIds: [goalGroup.body.id, goalApp.body.id],
      }),
    });
    expect(edited.status).toBe(200);

    const afterEdit = await api<{ items: LinkView[] }>(
      tokenA,
      `/v1/messages/${msg.body.id}/links`,
    );
    expect(afterEdit.body.items).toHaveLength(4);
    expect(afterEdit.body.items.filter((l) => l.active)).toHaveLength(2);
    expect(afterEdit.body.items.filter((l) => !l.active)).toHaveLength(2);

    // Cambiar tipo del objetivo en uso responde 409
    const badType = await api(tokenA, `/v1/goals/${goalGroup.body.id}`, {
      method: "PUT",
      body: JSON.stringify({
        name: "Grupo WA",
        type: "app",
        url: "https://miapp.com/otra",
      }),
    });
    expect(badType.status).toBe(409);

    // Cambiar URL del objetivo se propaga a la copia de búsqueda
    const updatedGoal = await api(tokenA, `/v1/goals/${goalGroup.body.id}`, {
      method: "PUT",
      body: JSON.stringify({
        name: "Grupo WA",
        type: "whatsapp_group",
        url: "https://chat.whatsapp.com/actualizado",
      }),
    });
    expect(updatedGoal.status).toBe(200);

    const lookupAfter = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { PK: linkLookupPk(shortLink.code), SK: META_SK },
      }),
    );
    expect(lookupAfter.Item?.targetUrl).toBe(
      "https://chat.whatsapp.com/actualizado",
    );

    // Borrar mensaje con enlaces responde 409
    const deleteBlocked = await api(tokenA, `/v1/messages/${msg.body.id}`, {
      method: "DELETE",
    });
    expect(deleteBlocked.status).toBe(409);
  });
});
