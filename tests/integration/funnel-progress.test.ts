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
  goalSk,
  itemHash,
  journeySk,
  siteStatsPk,
  tenantPk,
  visitorEventsPk,
} from "../../backend/src/lib/keys.js";

const DYNAMODB_ENDPOINT =
  process.env.DYNAMODB_ENDPOINT ?? "http://localhost:8000";
const TABLE_NAME = process.env.TABLE_NAME ?? "metrics-local";

process.env.DYNAMODB_ENDPOINT = DYNAMODB_ENDPOINT;
process.env.TABLE_NAME = TABLE_NAME;

function goalItem(input: {
  tenantId: string;
  id: string;
  url: string;
}) {
  const now = "2026-12-01T00:00:00.000Z";
  return {
    PK: tenantPk(input.tenantId),
    SK: goalSk(input.id),
    id: input.id,
    tenantId: input.tenantId,
    name: "Tienda",
    type: "app",
    url: input.url,
    createdAt: now,
    updatedAt: now,
  };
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
  it("cuenta el recorrido de venta, no duplica y aísla tenants", async () => {
    const { handler } = await import("../../backend/src/handlers/aggregate.js");
    const doc = createDocClient(DYNAMODB_ENDPOINT);
    const suffix = Date.now().toString(36);
    const tenantA = `fp-a-${suffix}`;
    const tenantB = `fp-b-${suffix}`;
    const goalId = `g-${suffix}`;
    const visitorId = "vis-sale-1";
    const siteKey = `goal:${goalId}`;
    const day = "2026-12-11";
    const rice = { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" };
    const hash = itemHash("product", "arroz-1kg");

    await doc.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: goalItem({
          tenantId: tenantA,
          id: goalId,
          url: `https://tienda-${suffix}.example`,
        }),
      }),
    );
    await doc.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: goalItem({
          tenantId: tenantB,
          id: goalId,
          url: `https://otra-${suffix}.example`,
        }),
      }),
    );

    const steps = [
      { id: "e-view", name: "view_item", type: "event", ts: `${day}T10:00:00.000Z` },
      { id: "e-cart", name: "add_to_cart", type: "event", ts: `${day}T10:05:00.000Z` },
      {
        id: "e-checkout",
        name: "begin_checkout",
        type: "event",
        ts: `${day}T10:10:00.000Z`,
      },
      {
        id: "e-buy",
        name: "purchase",
        type: "conversion",
        ts: `${day}T10:20:00.000Z`,
        value: 24.5,
      },
      { id: "e-share", name: "share", type: "event", ts: `${day}T10:25:00.000Z` },
    ];

    const events = steps.map((step) => ({
      PK: visitorEventsPk(tenantA, visitorId),
      SK: goalEventSk(step.ts, step.id),
      id: step.id,
      type: step.type,
      tenantId: tenantA,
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
          PK: visitorEventsPk(tenantA, visitorId),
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
          PK: goalFunnelStatsPk(tenantA, goalId),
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
          PK: goalFunnelStatsPk(tenantA, goalId),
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
          PK: siteStatsPk(tenantA, siteKey),
          SK: goalEventDaySk(day, "event", "share"),
        },
      }),
    );
    expect(shareCounter.Item).toMatchObject({ count: 1, name: "share" });

    const otherTenant = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: goalFunnelStatsPk(tenantB, goalId),
          SK: funnelDaySk("sale", 1, day),
        },
      }),
    );
    expect(otherTenant.Item).toBeUndefined();
  });
});
