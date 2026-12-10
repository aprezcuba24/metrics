import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { describe, expect, it } from "vitest";
import { createDocClient } from "../../backend/src/lib/dynamo.js";
import {
  CLICK_PREFIX,
  PREVIEW_PREFIX,
  linkEventsPk,
} from "../../backend/src/lib/keys.js";

const API_URL = process.env.API_URL ?? "http://localhost:3000";
const DYNAMODB_ENDPOINT =
  process.env.DYNAMODB_ENDPOINT ?? "http://localhost:8000";
const TABLE_NAME = process.env.TABLE_NAME ?? "metrics-local";

async function login(email: string): Promise<{ idToken: string; tenantId: string }> {
  const res = await fetch(`${API_URL}/local/auth`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email }),
  });
  expect(res.status).toBe(200);
  return (await res.json()) as { idToken: string; tenantId: string };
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
  kind: "short" | "app";
  targetUrl: string;
}

describe("Redirección de grupos (integración)", () => {
  it("responde 302, registra CLICK y PREVIEW con TTL sin IP, y 404 para enlaces de app", async () => {
    const suffix = Date.now();
    const { idToken, tenantId } = await login(`redirect-${suffix}@ejemplo.com`);

    const ch = await api<{ id: string }>(idToken, "/v1/channels", {
      method: "POST",
      body: JSON.stringify({
        name: "Facebook",
        network: "facebook",
        audienceSize: 500,
      }),
    });
    const goalGroup = await api<{ id: string }>(idToken, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Grupo Telegram",
        type: "telegram",
        url: "https://t.me/+invitacion123",
      }),
    });
    const goalApp = await api<{ id: string }>(idToken, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Mi App",
        type: "app",
        url: "https://miapp.com/promo",
      }),
    });

    const msg = await api<{ id: string }>(idToken, "/v1/messages", {
      method: "POST",
      body: JSON.stringify({
        title: "Campaña redirect",
        text: "Únete al grupo",
        channelIds: [ch.body.id],
        goalIds: [goalGroup.body.id, goalApp.body.id],
      }),
    });
    expect(msg.status).toBe(201);

    const listed = await api<{ items: LinkView[] }>(
      idToken,
      `/v1/messages/${msg.body.id}/links`,
    );
    const shortLink = listed.body.items.find((l) => l.kind === "short")!;
    const appLink = listed.body.items.find((l) => l.kind === "app")!;

    // Clic de persona
    const clickRes = await fetch(`${API_URL}/r/${shortLink.code}`, {
      redirect: "manual",
      headers: {
        "user-agent": "Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0.0.0",
        "x-forwarded-for": "198.51.100.42",
      },
    });
    expect(clickRes.status).toBe(302);
    expect(clickRes.headers.get("location")).toBe("https://t.me/+invitacion123");
    expect(clickRes.headers.get("cache-control")).toBe("no-store");

    // Vista previa de bot
    const previewRes = await fetch(`${API_URL}/r/${shortLink.code}`, {
      redirect: "manual",
      headers: {
        "user-agent": "facebookexternalhit/1.1",
      },
    });
    expect(previewRes.status).toBe(302);

    // Enlace de app responde 404
    const appRes = await fetch(`${API_URL}/r/${appLink.code}`, {
      redirect: "manual",
    });
    expect(appRes.status).toBe(404);

    // Comprobar eventos en DynamoDB Local
    const doc = createDocClient(DYNAMODB_ENDPOINT);
    const events = await doc.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk",
        ExpressionAttributeValues: {
          ":pk": linkEventsPk(tenantId, shortLink.code),
        },
      }),
    );

    const items = events.Items ?? [];
    const clickItem = items.find((i) =>
      String(i.SK).startsWith(CLICK_PREFIX),
    );
    const previewItem = items.find((i) =>
      String(i.SK).startsWith(PREVIEW_PREFIX),
    );

    expect(clickItem).toBeDefined();
    expect(clickItem?.type).toBe("click");
    expect(clickItem?.active).toBe(true);
    expect(clickItem?.expiresAt).toBeGreaterThan(Math.floor(Date.now() / 1000));
    expect(JSON.stringify(clickItem)).not.toContain("198.51.100.42");

    expect(previewItem).toBeDefined();
    expect(previewItem?.type).toBe("preview");
    expect(previewItem?.expiresAt).toBeGreaterThan(
      Math.floor(Date.now() / 1000),
    );
  });
});
