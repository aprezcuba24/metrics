import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { marshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBStreamEvent } from "aws-lambda";
import { describe, expect, it } from "vitest";
import { createDocClient } from "../../backend/src/lib/dynamo.js";
import {
  clickSk,
  conversionSk,
  linkEventsPk,
  previewSk,
  statsHourSk,
  statsTotalSk,
  visitSk,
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
});
