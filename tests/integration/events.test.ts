import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { describe, expect, it } from "vitest";
import { createDocClient } from "../../backend/src/lib/dynamo.js";
import {
  CONVERSION_PREFIX,
  GOAL_EVENT_PREFIX,
  VISIT_PREFIX,
  linkEventsPk,
  visitorEventsPk,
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
}

describe("Ingesta de eventos (integración)", () => {
  it("acepta visita válida, atribuye conversión, y rechaza origen no permitido, clave inválida y code de otro tenant", async () => {
    const suffix = Date.now();
    const tenantA = await login(`events-a-${suffix}@ejemplo.com`);
    const tenantB = await login(`events-b-${suffix}@ejemplo.com`);

    // Configurar orígenes permitidos en tenant A
    const updatedSettings = await api<{
      publicKey: string;
      allowedOrigins: string[];
    }>(tenantA.idToken, "/v1/settings", {
      method: "PUT",
      body: JSON.stringify({ allowedOrigins: ["https://miapp.com"] }),
    });
    expect(updatedSettings.status).toBe(200);
    const publicKeyA = updatedSettings.body.publicKey;

    const settingsB = await api<{ publicKey: string }>(
      tenantB.idToken,
      "/v1/settings",
    );
    const publicKeyB = settingsB.body.publicKey;

    // Crear canal, objetivo app y mensaje en tenant A
    const ch = await api<{ id: string }>(tenantA.idToken, "/v1/channels", {
      method: "POST",
      body: JSON.stringify({
        name: "Instagram",
        network: "instagram",
        audienceSize: 1000,
      }),
    });
    const goalApp = await api<{ id: string }>(tenantA.idToken, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "App Web",
        type: "app",
        url: "https://miapp.com",
      }),
    });
    const msg = await api<{ id: string }>(tenantA.idToken, "/v1/messages", {
      method: "POST",
      body: JSON.stringify({
        title: "Campaña app",
        text: "Entra a la app",
        channelIds: [ch.body.id],
        goalIds: [goalApp.body.id],
      }),
    });
    const listed = await api<{ items: LinkView[] }>(
      tenantA.idToken,
      `/v1/messages/${msg.body.id}/links`,
    );
    const appCode = listed.body.items[0]!.code;

    // 1. Clave inválida -> 401
    const badKeyRes = await fetch(`${API_URL}/v1/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mt-key": "pk_inexistente",
      },
      body: JSON.stringify({
        type: "visit",
        code: appCode,
        visitorId: "vis-1",
      }),
    });
    expect(badKeyRes.status).toBe(401);

    // 2. Origen no permitido -> 403
    const badOriginRes = await fetch(`${API_URL}/v1/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mt-key": publicKeyA,
        origin: "https://evil.com",
      },
      body: JSON.stringify({
        type: "visit",
        code: appCode,
        visitorId: "vis-1",
      }),
    });
    expect(badOriginRes.status).toBe(403);

    // 3. Code de otro tenant -> 404
    const crossTenantRes = await fetch(`${API_URL}/v1/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mt-key": publicKeyB,
      },
      body: JSON.stringify({
        type: "visit",
        code: appCode,
        visitorId: "vis-1",
      }),
    });
    expect(crossTenantRes.status).toBe(404);

    // 4. Visita válida -> 202
    const visitRes = await fetch(`${API_URL}/v1/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mt-key": publicKeyA,
        origin: "https://miapp.com",
      },
      body: JSON.stringify({
        type: "visit",
        code: appCode,
        visitorId: "vis-1",
      }),
    });
    expect(visitRes.status).toBe(202);

    // 5. Conversión atribuida -> 202
    const convRes = await fetch(`${API_URL}/v1/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mt-key": publicKeyA,
        origin: "https://miapp.com",
      },
      body: JSON.stringify({
        type: "conversion",
        visitorId: "vis-1",
        name: "signup",
        value: 1,
      }),
    });
    expect(convRes.status).toBe(202);

    // Verificar en DynamoDB Local
    const doc = createDocClient(DYNAMODB_ENDPOINT);
    const events = await doc.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk",
        ExpressionAttributeValues: {
          ":pk": linkEventsPk(tenantA.tenantId, appCode),
        },
      }),
    );

    const items = events.Items ?? [];
    const visitItem = items.find((i) => String(i.SK).startsWith(VISIT_PREFIX));
    const convItem = items.find((i) =>
      String(i.SK).startsWith(CONVERSION_PREFIX),
    );

    expect(visitItem).toBeDefined();
    expect(visitItem?.visitorId).toBe("vis-1");
    expect(convItem).toBeDefined();
    expect(convItem?.name).toBe("signup");
    expect(convItem?.value).toBe(1);
  });

  it("guarda conversión sin mensaje sin CONV# y no duplica una compra con orderId", async () => {
    const suffix = Date.now();
    const tenant = await login(`events-goal-${suffix}@ejemplo.com`);
    const settings = await api<{ publicKey: string }>(
      tenant.idToken,
      "/v1/settings",
      {
        method: "PUT",
        body: JSON.stringify({ allowedOrigins: ["https://tienda.com"] }),
      },
    );
    expect(settings.status).toBe(200);
    const publicKey = settings.body.publicKey;

    const goalApp = await api<{ id: string }>(tenant.idToken, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Tienda",
        type: "app",
        url: "https://tienda.com",
      }),
    });
    expect(goalApp.status).toBe(201);

    const unattributedVisitor = `vis-free-${suffix}`;
    const unattributed = await fetch(`${API_URL}/v1/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mt-key": publicKey,
        origin: "https://tienda.com",
      },
      body: JSON.stringify({
        type: "conversion",
        visitorId: unattributedVisitor,
        name: "signup",
      }),
    });
    expect(unattributed.status).toBe(202);

    const doc = createDocClient(DYNAMODB_ENDPOINT);
    const goalEvents = await doc.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk",
        ExpressionAttributeValues: {
          ":pk": visitorEventsPk(tenant.tenantId, unattributedVisitor),
        },
      }),
    );
    const stored = (goalEvents.Items ?? []).filter((item) =>
      String(item.SK).startsWith(GOAL_EVENT_PREFIX),
    );
    expect(stored).toHaveLength(1);
    expect(stored[0]?.type).toBe("conversion");
    expect(stored[0]?.name).toBe("signup");
    expect(stored[0]?.siteKey).toBe(`goal:${goalApp.body.id}`);

    const purchaseVisitor = `vis-buy-${suffix}`;
    const purchaseBody = {
      type: "conversion",
      visitorId: purchaseVisitor,
      name: "purchase",
      value: 12,
      orderId: `ord-${suffix}`,
    };
    const first = await fetch(`${API_URL}/v1/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mt-key": publicKey,
        origin: "https://tienda.com",
      },
      body: JSON.stringify(purchaseBody),
    });
    const second = await fetch(`${API_URL}/v1/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mt-key": publicKey,
        origin: "https://tienda.com",
      },
      body: JSON.stringify(purchaseBody),
    });
    expect(first.status).toBe(202);
    expect(second.status).toBe(202);

    const purchases = await doc.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk",
        ExpressionAttributeValues: {
          ":pk": visitorEventsPk(tenant.tenantId, purchaseVisitor),
        },
      }),
    );
    const purchaseEvents = (purchases.Items ?? []).filter((item) =>
      String(item.SK).startsWith(GOAL_EVENT_PREFIX),
    );
    expect(purchaseEvents).toHaveLength(1);
    expect(purchaseEvents[0]?.orderId).toBe(`ord-${suffix}`);
  });
});

