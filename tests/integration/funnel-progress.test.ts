import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { marshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBStreamEvent } from "aws-lambda";
import { describe, expect, it } from "vitest";
import { createDocClient } from "../../backend/src/lib/dynamo.js";
import {
  funnelDaySk,
  funnelItemDaySk,
  goalEventDaySk,
  goalEventSk,
  goalFunnelStatsPk,
  itemHash,
  journeySk,
  siteStatsPk,
  visitorEventsPk,
} from "../../backend/src/lib/keys.js";

const API_URL = process.env.API_URL ?? "http://localhost:3000";
const DYNAMODB_ENDPOINT =
  process.env.DYNAMODB_ENDPOINT ?? "http://localhost:8000";
const TABLE_NAME = process.env.TABLE_NAME ?? "metrics-local";

process.env.DYNAMODB_ENDPOINT = DYNAMODB_ENDPOINT;
process.env.TABLE_NAME = TABLE_NAME;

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
  return { status: res.status, body: (await res.json()) as T };
}

function streamOf(items: Record<string, unknown>[]): DynamoDBStreamEvent {
  return {
    Records: items.map((item, idx) => ({
      eventID: `fp-${idx}`,
      eventName: "INSERT",
      dynamodb: {
        SequenceNumber: String(idx + 1),
        NewImage: marshall(item),
      },
    })),
  } as unknown as DynamoDBStreamEvent;
}

describe("Integración: avance de embudos", () => {
  it("cuenta el recorrido de venta, lo lee en el reporte y aísla tenants", async () => {
    const { handler } = await import("../../backend/src/handlers/aggregate.js");
    const doc = createDocClient(DYNAMODB_ENDPOINT);
    const suffix = Date.now().toString(36);
    const tenantA = await login(`fp-a-${suffix}@ejemplo.com`);
    const tenantB = await login(`fp-b-${suffix}@ejemplo.com`);
    const goalA = await api<{ id: string }>(tenantA.token, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Tienda",
        type: "app",
        url: `https://tienda-${suffix}.example`,
      }),
    });
    const goalB = await api<{ id: string }>(tenantB.token, "/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: "Otra",
        type: "app",
        url: `https://otra-${suffix}.example`,
      }),
    });
    expect(goalA.status).toBe(201);
    expect(goalB.status).toBe(201);

    const goalId = goalA.body.id;
    const visitorId = "vis-sale-1";
    const siteKey = `goal:${goalId}`;
    const started = new Date();
    const day = started.toISOString().slice(0, 10);
    const at = (minutes: number) =>
      new Date(started.getTime() + minutes * 60_000).toISOString();
    const rice = { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" };
    const hash = itemHash("product", "arroz-1kg");

    const steps = [
      { id: "e-view", name: "view_item", type: "event", ts: at(0) },
      { id: "e-cart", name: "add_to_cart", type: "event", ts: at(5) },
      {
        id: "e-checkout",
        name: "begin_checkout",
        type: "event",
        ts: at(10),
      },
      {
        id: "e-buy",
        name: "purchase",
        type: "conversion",
        ts: at(20),
        value: 24.5,
      },
      { id: "e-share", name: "share", type: "event", ts: at(25) },
    ];

    const events = steps.map((step) => ({
      PK: visitorEventsPk(tenantA.tenantId, visitorId),
      SK: goalEventSk(step.ts, step.id),
      id: step.id,
      type: step.type,
      tenantId: tenantA.tenantId,
      visitorId,
      siteKey,
      name: step.name,
      item: rice,
      ts: step.ts,
      ...("value" in step ? { value: step.value } : {}),
    }));

    for (const item of events) {
      await doc.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
    }

    const batch = streamOf(events);
    expect((await handler(batch)).batchItemFailures).toEqual([]);
    expect((await handler(batch)).batchItemFailures).toEqual([]);

    const journey = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: visitorEventsPk(tenantA.tenantId, visitorId),
          SK: journeySk(goalId, "sale", 1),
        },
      }),
    );
    expect(journey.Item).toMatchObject({
      reachedStep: 3,
      startedDay: day,
      originId: "arroz-1kg",
      revision: 4,
    });

    const funnelDay = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: goalFunnelStatsPk(tenantA.tenantId, goalId),
          SK: funnelDaySk("sale", 1, day),
        },
      }),
    );
    expect(funnelDay.Item).toMatchObject({
      s0: 1,
      s1: 1,
      s2: 1,
      s3: 1,
    });

    const funnelItem = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: goalFunnelStatsPk(tenantA.tenantId, goalId),
          SK: funnelItemDaySk("sale", 1, day, hash),
        },
      }),
    );
    expect(funnelItem.Item).toMatchObject({
      count: 1,
      itemId: "arroz-1kg",
      itemName: "Arroz 1 kg",
    });

    const shareCounter = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: siteStatsPk(tenantA.tenantId, siteKey),
          SK: goalEventDaySk(day, "event", "share"),
        },
      }),
    );
    expect(shareCounter.Item).toMatchObject({ count: 1, name: "share" });

    const report = await api<{
      funnels: Array<{
        id: string;
        version: number;
        steps: Array<{ name: string; count: number }>;
        completed: number;
        completedWithoutItem: number;
        items: Array<{ id?: string; name?: string; count: number }>;
      }> | null;
      events: Array<{ name: string; count: number }>;
    }>(tenantA.token, `/v1/stats/goals/${goalId}?days=7`);
    expect(report.status).toBe(200);
    expect(report.body.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "share", count: 1 }),
      ]),
    );
    expect(report.body.funnels).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "sale",
          version: 1,
          completed: 1,
          completedWithoutItem: 0,
          steps: [
            { name: "view_item", count: 1 },
            { name: "add_to_cart", count: 1 },
            { name: "begin_checkout", count: 1 },
            { name: "purchase", count: 1 },
          ],
          items: [
            expect.objectContaining({
              id: "arroz-1kg",
              name: "Arroz 1 kg",
              count: 1,
            }),
          ],
        }),
      ]),
    );

    const otherReport = await api<{
      funnels: Array<{ id: string; completed: number }> | null;
    }>(tenantB.token, `/v1/stats/goals/${goalB.body.id}?days=7`);
    expect(otherReport.status).toBe(200);
    expect(otherReport.body.funnels?.[0]).toMatchObject({
      id: "sale",
      completed: 0,
    });

    const otherTenant = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: goalFunnelStatsPk(tenantB.tenantId, goalB.body.id),
          SK: funnelDaySk("sale", 1, day),
        },
      }),
    );
    expect(otherTenant.Item).toBeUndefined();
  });
});
