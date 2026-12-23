import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { describe, expect, it } from "vitest";
import { createDocClient } from "../../backend/src/lib/dynamo.js";
import { funnelGoalPrefix, tenantPk } from "../../backend/src/lib/keys.js";

const API_URL = process.env.API_URL ?? "http://localhost:3000";
const DYNAMODB_ENDPOINT =
  process.env.DYNAMODB_ENDPOINT ?? "http://localhost:8000";
const TABLE_NAME = process.env.TABLE_NAME ?? "metrics-local";

async function login(
  email: string,
): Promise<{ token: string; tenantId: string }> {
  const res = await fetch(`${API_URL}/local/auth`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email }),
  });
  expect(res.status).toBe(200);
  const body = (await res.json()) as { idToken: string; tenantId: string };
  return { token: body.idToken, tenantId: body.tenantId };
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

interface FunnelBody {
  id: string;
  name: string;
  steps: string[];
  windowDays: number;
  active: boolean;
  version: number;
}

describe("Integración: embudos de un objetivo", () => {
  it("lista la plantilla, edita, aísla tenants y limpia al borrar el objetivo", async () => {
    const suffix = Date.now();
    const tenantA = await login(`funnel-a-${suffix}@ejemplo.com`);
    const tenantB = await login(`funnel-b-${suffix}@ejemplo.com`);
    const tokenA = tenantA.token;
    const tokenB = tenantB.token;

    const goal = await api<{ id: string }>(tokenA, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Tienda",
        type: "app",
        url: "https://tienda.example/funnels",
      }),
    });
    expect(goal.status).toBe(201);

    const listed = await api<{ items: FunnelBody[] }>(
      tokenA,
      `/v1/goals/${goal.body.id}/funnels`,
    );
    expect(listed.status).toBe(200);
    expect(listed.body.items).toHaveLength(1);
    expect(listed.body.items[0]).toMatchObject({
      id: "sale",
      active: true,
      version: 1,
    });

    const created = await api<FunnelBody>(
      tokenA,
      `/v1/goals/${goal.body.id}/funnels`,
      {
        method: "POST",
        body: JSON.stringify({
          name: "Registro",
          steps: ["view_item", "sign_up"],
          windowDays: 1,
        }),
      },
    );
    expect(created.status).toBe(201);
    expect(created.body.version).toBe(1);

    const edited = await api<FunnelBody>(
      tokenA,
      `/v1/goals/${goal.body.id}/funnels/sale`,
      {
        method: "PUT",
        body: JSON.stringify({
          name: "Venta",
          steps: ["view_item", "add_to_cart", "begin_checkout", "purchase"],
          windowDays: 30,
          active: false,
        }),
      },
    );
    expect(edited.status).toBe(200);
    expect(edited.body.active).toBe(false);
    expect(edited.body.version).toBe(2);

    const foreign = await api(tokenB, `/v1/goals/${goal.body.id}/funnels`);
    expect(foreign.status).toBe(404);

    const group = await api<{ id: string }>(tokenA, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Grupo",
        type: "whatsapp_group",
        url: "https://chat.whatsapp.com/funnels",
      }),
    });
    expect(group.status).toBe(201);
    expect(
      (await api(tokenA, `/v1/goals/${group.body.id}/funnels`)).status,
    ).toBe(409);

    const goals = await api<{ items: { id: string }[] }>(tokenA, "/v1/goals");
    expect(goals.body.items.map((item) => item.id)).toEqual(
      expect.arrayContaining([goal.body.id, group.body.id]),
    );
    expect(goals.body.items.some((item) => item.id === "sale")).toBe(false);

    expect(
      (
        await api(tokenA, `/v1/goals/${goal.body.id}`, { method: "DELETE" })
      ).status,
    ).toBe(204);
    expect(
      (await api(tokenA, `/v1/goals/${goal.body.id}/funnels`)).status,
    ).toBe(404);

    process.env.DYNAMODB_ENDPOINT = DYNAMODB_ENDPOINT;
    process.env.TABLE_NAME = TABLE_NAME;
    const leftover = await createDocClient(DYNAMODB_ENDPOINT).send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: {
          ":pk": tenantPk(tenantA.tenantId),
          ":prefix": funnelGoalPrefix(goal.body.id),
        },
      }),
    );
    expect(leftover.Items ?? []).toEqual([]);

    expect(
      (
        await api(tokenA, `/v1/goals/${group.body.id}`, { method: "DELETE" })
      ).status,
    ).toBe(204);
  });
});
