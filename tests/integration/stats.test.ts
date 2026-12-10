import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { marshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBStreamEvent } from "aws-lambda";
import { describe, expect, it } from "vitest";
import { createDocClient } from "../../backend/src/lib/dynamo.js";
import {
  clickSk,
  linkEventsPk,
  visitSk,
} from "../../backend/src/lib/keys.js";

const API_URL = process.env.API_URL ?? "http://localhost:3000";
const DYNAMODB_ENDPOINT =
  process.env.DYNAMODB_ENDPOINT ?? "http://localhost:8000";
const TABLE_NAME = process.env.TABLE_NAME ?? "metrics-local";

process.env.DYNAMODB_ENDPOINT = DYNAMODB_ENDPOINT;
process.env.TABLE_NAME = TABLE_NAME;

async function api<T>(
  path: string,
  token: string,
  init?: RequestInit,
): Promise<{ status: number; body: T }> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  return { status: res.status, body: (await res.json()) as T };
}

describe("Integración: endpoints /v1/stats", () => {
  it("agrega eventos y devuelve KPIs, curva de 48 h, desglose y comparativas", async () => {
    const { handler } = await import("../../backend/src/handlers/aggregate.js");
    const doc = createDocClient(DYNAMODB_ENDPOINT);
    const suffix = Date.now().toString(36);

    const authRes = await fetch(`${API_URL}/local/auth`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: `stats-${suffix}@example.com` }),
    });
    const { token, tenantId } = (await authRes.json()) as {
      token: string;
      tenantId: string;
    };

    const chRes = await api<{ id: string }>("/v1/channels", token, {
      method: "POST",
      body: JSON.stringify({
        name: "Instagram principal",
        network: "instagram",
        audienceSize: 100,
      }),
    });
    const goalGroup = await api<{ id: string }>("/v1/goals", token, {
      method: "POST",
      body: JSON.stringify({
        name: "Grupo WA",
        type: "whatsapp_group",
        targetUrl: "https://chat.whatsapp.com/abc",
      }),
    });
    const goalApp = await api<{ id: string }>("/v1/goals", token, {
      method: "POST",
      body: JSON.stringify({
        name: "Mi App",
        type: "app",
        targetUrl: "https://miapp.example.com",
      }),
    });

    const publishedAt = "2026-12-09T10:00:00.000Z";
    const msgRes = await api<{ id: string }>("/v1/messages", token, {
      method: "POST",
      body: JSON.stringify({
        title: "Campaña stats",
        text: "Texto de prueba",
        publishedAt,
        channelIds: [chRes.body.id],
        goalIds: [goalGroup.body.id, goalApp.body.id],
      }),
    });

    const linksRes = await api<{
      items: Array<{ code: string; goalType: string; goalId: string }>;
    }>(`/v1/messages/${msgRes.body.id}/links`, token);

    const groupLink = linksRes.body.items.find(
      (l) => l.goalType === "whatsapp_group",
    )!;
    const appLink = linksRes.body.items.find((l) => l.goalType === "app")!;

    const events = [
      {
        PK: linkEventsPk(tenantId, groupLink.code),
        SK: clickSk("2026-12-09T10:15:00.000Z", "ev1"),
        id: "ev1",
        type: "click",
        tenantId,
        code: groupLink.code,
        messageId: msgRes.body.id,
        channelId: chRes.body.id,
        goalId: goalGroup.body.id,
        goalType: "whatsapp_group",
        ts: "2026-12-09T10:15:00.000Z",
        visitorHash: "vh-1",
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile",
        country: "ES",
      },
      {
        PK: linkEventsPk(tenantId, appLink.code),
        SK: visitSk("2026-12-09T11:05:00.000Z", "ev2"),
        id: "ev2",
        type: "visit",
        tenantId,
        code: appLink.code,
        messageId: msgRes.body.id,
        channelId: chRes.body.id,
        goalId: goalApp.body.id,
        goalType: "app",
        ts: "2026-12-09T11:05:00.000Z",
        visitorId: "vis-1",
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        country: "MX",
      },
    ];

    for (const item of events) {
      await doc.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
    }

    const streamEvent = {
      Records: events.map((item, idx) => ({
        eventID: `s-${idx}`,
        eventName: "INSERT",
        dynamodb: {
          SequenceNumber: String(idx + 1),
          NewImage: marshall(item),
        },
      })),
    } as unknown as DynamoDBStreamEvent;

    const agg = await handler(streamEvent);
    expect(agg.batchItemFailures).toEqual([]);

    const msgStats = await api<{
      kpis: { clicks: number; visits: number; uniqueVisitors: number; exposedAudience: number; ctr: number };
      timeToFirstEventSeconds: number;
      hourly: Array<{ hour: string; uniqueVisitors: number }>;
      breakdown: { device: Array<{ value: string; count: number }>; country: Array<{ value: string; count: number }> };
    }>(`/v1/stats/messages/${msgRes.body.id}?tz=UTC`, token);

    expect(msgStats.status).toBe(200);
    expect(msgStats.body.kpis).toMatchObject({
      clicks: 1,
      visits: 1,
      uniqueVisitors: 2,
      exposedAudience: 100,
      ctr: 0.02,
    });
    expect(msgStats.body.timeToFirstEventSeconds).toBe(900);
    expect(msgStats.body.hourly).toHaveLength(48);
    expect(msgStats.body.hourly[0]?.uniqueVisitors).toBe(1);
    expect(msgStats.body.hourly[1]?.uniqueVisitors).toBe(1);
    expect(msgStats.body.breakdown.country).toEqual([
      { value: "ES", count: 1 },
      { value: "MX", count: 1 },
    ]);

    const overview = await api<{
      totals: { clicks: number; visits: number; uniqueVisitors: number };
      messages: Array<{ messageId: string }>;
      byChannel: Array<{ channelId: string; uniqueVisitors: number }>;
      byGoal: Array<{ goalId: string; uniqueVisitors: number }>;
    }>("/v1/stats/overview?tz=UTC", token);

    expect(overview.status).toBe(200);
    expect(overview.body.totals).toMatchObject({
      clicks: 1,
      visits: 1,
      uniqueVisitors: 2,
    });
    expect(overview.body.messages).toHaveLength(1);
    expect(overview.body.byChannel[0]?.uniqueVisitors).toBe(2);
    expect(overview.body.byGoal).toHaveLength(2);
  });
});
