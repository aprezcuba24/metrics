import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { marshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBStreamEvent } from "aws-lambda";
import { describe, expect, it } from "vitest";
import { createDocClient } from "../../backend/src/lib/dynamo.js";
import {
  clickSk,
  conversionSk,
  goalEventDaySk,
  goalEventSk,
  goalItemDaySk,
  itemHash,
  linkEventsPk,
  previewSk,
  siteStatsPk,
  statsHourSk,
  statsTotalSk,
  visitSk,
  visitorEventsPk,
} from "../../backend/src/lib/keys.js";

const DYNAMODB_ENDPOINT =
  process.env.DYNAMODB_ENDPOINT ?? "http://localhost:8000";
const TABLE_NAME = process.env.TABLE_NAME ?? "metrics-local";

process.env.DYNAMODB_ENDPOINT = DYNAMODB_ENDPOINT;
process.env.TABLE_NAME = TABLE_NAME;

async function getStats(
  doc: ReturnType<typeof createDocClient>,
  tenantId: string,
  code: string,
  sk: string,
) {
  const res = await doc.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: linkEventsPk(tenantId, code), SK: sk },
    }),
  );
  return res.Item;
}

describe("Integración: agregación de eventos", () => {
  it("agrega clics, vistas previas, visitas, conversiones y mantiene idempotencia", async () => {
    const { handler } = await import("../../backend/src/handlers/aggregate.js");
    const doc = createDocClient(DYNAMODB_ENDPOINT);
    const suffix = Date.now().toString(36);
    const tenantId = `agg-t-${suffix}`;
    const code = `agg-c-${suffix}`;
    const pk = linkEventsPk(tenantId, code);
    const hour = "2026-12-09T18";

    const items = [
      {
        PK: pk,
        SK: clickSk(`${hour}:05:00.000Z`, "e1"),
        id: "e1",
        type: "click",
        tenantId,
        code,
        messageId: "m1",
        channelId: "ch1",
        goalId: "g1",
        goalType: "whatsapp_group",
        ts: `${hour}:05:00.000Z`,
        visitorHash: "vh-1",
      },
      {
        PK: pk,
        SK: clickSk(`${hour}:06:00.000Z`, "e2"),
        id: "e2",
        type: "click",
        tenantId,
        code,
        messageId: "m1",
        channelId: "ch1",
        goalId: "g1",
        goalType: "whatsapp_group",
        ts: `${hour}:06:00.000Z`,
        visitorHash: "vh-1",
      },
      {
        PK: pk,
        SK: previewSk(`${hour}:07:00.000Z`, "e3"),
        id: "e3",
        type: "preview",
        tenantId,
        code,
        messageId: "m1",
        channelId: "ch1",
        goalId: "g1",
        goalType: "whatsapp_group",
        ts: `${hour}:07:00.000Z`,
        visitorHash: "vh-bot",
      },
      {
        PK: pk,
        SK: visitSk(`${hour}:10:00.000Z`, "e4"),
        id: "e4",
        type: "visit",
        tenantId,
        code,
        messageId: "m1",
        channelId: "ch1",
        goalId: "g1",
        goalType: "app",
        ts: `${hour}:10:00.000Z`,
        visitorId: "vis-1",
      },
      {
        PK: pk,
        SK: conversionSk(`${hour}:15:00.000Z`, "e5"),
        id: "e5",
        type: "conversion",
        tenantId,
        code,
        messageId: "m1",
        channelId: "ch1",
        goalId: "g1",
        goalType: "app",
        ts: `${hour}:15:00.000Z`,
        visitorId: "vis-1",
        value: 25.5,
      },
    ];

    for (const item of items) {
      await doc.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
    }

    const streamEvent = {
      Records: items.map((item, idx) => ({
        eventID: `ev-${idx}`,
        eventName: "INSERT",
        dynamodb: {
          SequenceNumber: String(idx + 1),
          NewImage: marshall(item),
        },
      })),
    } as unknown as DynamoDBStreamEvent;

    const first = await handler(streamEvent);
    expect(first.batchItemFailures).toEqual([]);

    // Reenvío del mismo lote: debe ser idempotente y no duplicar contadores
    const second = await handler(streamEvent);
    expect(second.batchItemFailures).toEqual([]);

    const total = await getStats(doc, tenantId, code, statsTotalSk());
    expect(total).toMatchObject({
      tenantId,
      code,
      messageId: "m1",
      channelId: "ch1",
      goalId: "g1",
      clicks: 2,
      previews: 1,
      visits: 1,
      uniqueVisitors: 2,
      conversions: 1,
      conversionValue: 25.5,
      firstEventAt: `${hour}:05:00.000Z`,
    });

    const hourly = await getStats(doc, tenantId, code, statsHourSk(hour));
    expect(hourly).toMatchObject({
      tenantId,
      code,
      hour,
      clicks: 2,
      previews: 1,
      visits: 1,
      uniqueVisitors: 2,
      conversions: 1,
      conversionValue: 25.5,
    });
  });

  it("agrega eventos de objetivo con idempotencia y no mezcla CONV# con EVENT#", async () => {
    const { handler } = await import("../../backend/src/handlers/aggregate.js");
    const doc = createDocClient(DYNAMODB_ENDPOINT);
    const suffix = Date.now().toString(36);
    const tenantId = `goal-agg-${suffix}`;
    const code = `goal-c-${suffix}`;
    const siteKey = "goal:g-1";
    const visitorId = "vis-goal-1";
    const day = "2026-12-10";
    const shareTs = `${day}T18:05:00.000Z`;
    const purchaseTs = `${day}T18:15:00.000Z`;
    const item = { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" };

    const share = {
      PK: visitorEventsPk(tenantId, visitorId),
      SK: goalEventSk(shareTs, "e-share"),
      id: "e-share",
      type: "event",
      tenantId,
      visitorId,
      siteKey,
      name: "share",
      item,
      ts: shareTs,
    };
    const purchaseEvent = {
      PK: visitorEventsPk(tenantId, visitorId),
      SK: goalEventSk(purchaseTs, "e-purchase"),
      id: "e-purchase",
      type: "conversion",
      tenantId,
      visitorId,
      siteKey,
      name: "purchase",
      value: 24.5,
      item,
      ts: purchaseTs,
    };
    const purchaseConv = {
      PK: linkEventsPk(tenantId, code),
      SK: conversionSk(purchaseTs, "e-purchase"),
      id: "e-purchase",
      type: "conversion",
      tenantId,
      code,
      messageId: "m1",
      channelId: "ch1",
      goalId: "g1",
      goalType: "app",
      visitorId,
      name: "purchase",
      value: 24.5,
      ts: purchaseTs,
    };

    const items = [share, purchaseEvent, purchaseConv];
    for (const row of items) {
      await doc.send(new PutCommand({ TableName: TABLE_NAME, Item: row }));
    }

    const streamEvent = {
      Records: items.map((row, idx) => ({
        eventID: `goal-${idx}`,
        eventName: "INSERT",
        dynamodb: {
          SequenceNumber: String(idx + 1),
          NewImage: marshall(row),
        },
      })),
    } as unknown as DynamoDBStreamEvent;

    const first = await handler(streamEvent);
    expect(first.batchItemFailures).toEqual([]);
    const second = await handler(streamEvent);
    expect(second.batchItemFailures).toEqual([]);

    const sitePk = siteStatsPk(tenantId, siteKey);
    const shareCounter = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { PK: sitePk, SK: goalEventDaySk(day, "event", "share") },
      }),
    );
    expect(shareCounter.Item).toMatchObject({
      tenantId,
      day,
      siteKey,
      type: "event",
      name: "share",
      count: 1,
      value: 0,
    });

    const shareItem = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: sitePk,
          SK: goalItemDaySk(day, "event", "share", itemHash("product", "arroz-1kg")),
        },
      }),
    );
    expect(shareItem.Item).toMatchObject({
      count: 1,
      itemId: "arroz-1kg",
      itemType: "product",
      itemName: "Arroz 1 kg",
    });

    const purchaseCounter = await doc.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { PK: sitePk, SK: goalEventDaySk(day, "conversion", "purchase") },
      }),
    );
    expect(purchaseCounter.Item).toMatchObject({
      type: "conversion",
      name: "purchase",
      count: 1,
      value: 24.5,
    });

    const messageTotal = await getStats(doc, tenantId, code, statsTotalSk());
    expect(messageTotal).toMatchObject({
      conversions: 1,
      conversionValue: 24.5,
    });
  });
});
