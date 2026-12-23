import { TransactionCanceledException } from "@aws-sdk/client-dynamodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  funnelDaySk,
  funnelItemDaySk,
  goalEventDaySk,
  goalFunnelStatsPk,
  goalItemDaySk,
  itemHash,
  siteStatsPk,
  statsHourSk,
} from "../../../backend/src/lib/keys.js";
import {
  applyGoalEvent,
  getFunnelJourney,
  queryFunnelDays,
  queryFunnelItemDays,
  queryGoalEventDays,
  queryGoalItemDays,
  queryHourly,
} from "../../../backend/src/repositories/stats.js";
import type {
  FunnelProgressWrite,
  GoalDayIncrement,
} from "../../../backend/src/types/stats.js";

const mockSend = vi.fn();

vi.mock("../../../backend/src/lib/dynamo.js", () => ({
  docClient: { send: (...args: unknown[]) => mockSend(...args) },
  getTableName: () => "metrics-local",
}));

const increment: GoalDayIncrement = {
  eventPk: "TENANT#t1#VISITOR#v1",
  eventSk: "EVENT#2026-12-09T15:00:00.000Z#e1",
  tenantId: "t1",
  day: "2026-12-09",
  siteKey: "goal:g-1",
  type: "event",
  name: "share",
  count: 1,
  value: 0,
};

function conflictError() {
  return new TransactionCanceledException({
    message: "Transaction cancelled",
    $metadata: {},
    CancellationReasons: [{ Code: "TransactionConflict" }],
  });
}

describe("applyGoalEvent", () => {
  beforeEach(() => {
    mockSend.mockReset();
  });

  it("reintenta TransactionConflict y aplica en el siguiente intento", async () => {
    mockSend.mockRejectedValueOnce(conflictError()).mockResolvedValueOnce({});

    const result = await applyGoalEvent(
      increment,
      "2026-12-09T15:00:00.000Z",
    );

    expect(result).toBe("applied");
    expect(mockSend).toHaveBeenCalledTimes(2);
  });

  it("omite el evento si ya estaba agregado", async () => {
    mockSend.mockRejectedValueOnce(
      new TransactionCanceledException({
        message: "Transaction cancelled",
        $metadata: {},
        CancellationReasons: [{ Code: "ConditionalCheckFailed" }],
      }),
    );

    expect(
      await applyGoalEvent(increment, "2026-12-09T15:00:00.000Z"),
    ).toBe("already_aggregated");
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  it("devuelve journey_conflict si la revisión del recorrido no coincide", async () => {
    const progress: FunnelProgressWrite = {
      goalId: "g-1",
      funnelId: "sale",
      version: 1,
      day: "2026-12-09",
      expectedRevision: 1,
      journey: {
        goalId: "g-1",
        funnelId: "sale",
        version: 1,
        startedAt: "2026-12-09T15:00:00.000Z",
        startedDay: "2026-12-09",
        reachedStep: 1,
        revision: 2,
      },
      stepIndexes: [1],
      visitorId: "v1",
      expiresAt: 1_800_000_000,
    };
    mockSend.mockRejectedValueOnce(
      new TransactionCanceledException({
        message: "Transaction cancelled",
        $metadata: {},
        CancellationReasons: [
          { Code: "None" },
          { Code: "None" },
          { Code: "ConditionalCheckFailed" },
        ],
      }),
    );

    expect(
      await applyGoalEvent(increment, "2026-12-09T15:00:00.000Z", [progress]),
    ).toBe("journey_conflict");
  });
});

describe("getFunnelJourney", () => {
  beforeEach(() => {
    mockSend.mockReset();
  });

  it("lee el recorrido con consistencia fuerte", async () => {
    mockSend.mockResolvedValueOnce({
      Item: {
        goalId: "g-1",
        funnelId: "sale",
        version: 1,
        startedAt: "2026-12-09T15:00:00.000Z",
        startedDay: "2026-12-09",
        reachedStep: 0,
        revision: 1,
        originHash: "abc",
        originId: "sku-1",
      },
    });

    const journey = await getFunnelJourney(
      "TENANT#t1#VISITOR#v1",
      "g-1",
      "sale",
      1,
    );
    expect(journey).toMatchObject({
      reachedStep: 0,
      revision: 1,
      originItem: { hash: "abc", id: "sku-1" },
    });
    expect(commandInput(mockSend.mock.calls[0]![0])).toMatchObject({
      ConsistentRead: true,
      Key: {
        PK: "TENANT#t1#VISITOR#v1",
        SK: "JOURNEY#g-1#sale#1",
      },
    });
  });
});

function commandInput(call: unknown): Record<string, unknown> {
  return (call as { input: Record<string, unknown> }).input;
}

describe("consultas del reporte por objetivo", () => {
  beforeEach(() => {
    mockSend.mockReset();
  });

  it("queryHourly pagina hasta agotar LastEvaluatedKey", async () => {
    mockSend
      .mockResolvedValueOnce({
        Items: [
          {
            hour: "2026-12-09T10",
            clicks: 1,
            previews: 0,
            visits: 0,
            uniqueVisitors: 1,
            conversions: 0,
            conversionValue: 0,
          },
        ],
        LastEvaluatedKey: { PK: "p", SK: statsHourSk("2026-12-09T10") },
      })
      .mockResolvedValueOnce({
        Items: [
          {
            hour: "2026-12-09T11",
            clicks: 2,
            previews: 0,
            visits: 0,
            uniqueVisitors: 1,
            conversions: 0,
            conversionValue: 0,
          },
        ],
      });

    const buckets = await queryHourly(
      "t1",
      "code-1",
      "2026-12-09T00",
      "2026-12-15T23",
    );

    expect(buckets.map((b) => b.clicks)).toEqual([1, 2]);
    expect(mockSend).toHaveBeenCalledTimes(2);
    expect(commandInput(mockSend.mock.calls[1]![0]).ExclusiveStartKey).toEqual({
      PK: "p",
      SK: statsHourSk("2026-12-09T10"),
    });
  });

  it("queryGoalEventDays y queryGoalItemDays paginan y toman el hash del final de la SK", async () => {
    const hash = itemHash("product", "sku-1");
    mockSend
      .mockResolvedValueOnce({
        Items: [
          {
            SK: goalEventDaySk("2026-12-09", "event", "share"),
            day: "2026-12-09",
            type: "event",
            name: "share",
            count: 2,
            value: 0,
          },
        ],
        LastEvaluatedKey: { PK: "p", SK: "s" },
      })
      .mockResolvedValueOnce({
        Items: [
          {
            SK: goalEventDaySk("2026-12-10", "conversion", "purchase"),
            day: "2026-12-10",
            type: "conversion",
            name: "purchase",
            count: 1,
            value: 20,
          },
        ],
      })
      .mockResolvedValueOnce({
        Items: [
          {
            SK: goalItemDaySk("2026-12-09", "event", "share", hash),
            day: "2026-12-09",
            type: "event",
            name: "share",
            count: 2,
            value: 0,
            itemId: "sku-1",
            itemType: "product",
            itemName: "Camiseta",
          },
        ],
      });

    const events = await queryGoalEventDays(
      "t1",
      "goal:g-1",
      "2026-12-09",
      "2026-12-15",
    );
    const items = await queryGoalItemDays(
      "t1",
      "goal:g-1",
      "2026-12-09",
      "2026-12-15",
    );

    expect(events).toEqual([
      {
        day: "2026-12-09",
        type: "event",
        name: "share",
        count: 2,
        value: 0,
      },
      {
        day: "2026-12-10",
        type: "conversion",
        name: "purchase",
        count: 1,
        value: 20,
      },
    ]);
    expect(items).toEqual([
      {
        day: "2026-12-09",
        type: "event",
        name: "share",
        count: 2,
        value: 0,
        hash,
        itemId: "sku-1",
        itemType: "product",
        itemName: "Camiseta",
      },
    ]);
    expect(commandInput(mockSend.mock.calls[0]![0])).toMatchObject({
      KeyConditionExpression: "PK = :pk AND SK BETWEEN :from AND :to",
      ExpressionAttributeValues: {
        ":pk": siteStatsPk("t1", "goal:g-1"),
        ":from": "STATS#ED#2026-12-09#",
        ":to": "STATS#ED#2026-12-15#\uffff",
      },
    });
    expect(commandInput(mockSend.mock.calls[2]![0])).toMatchObject({
      ExpressionAttributeValues: {
        ":pk": siteStatsPk("t1", "goal:g-1"),
        ":from": "STATS#ID#2026-12-09#",
        ":to": "STATS#ID#2026-12-15#\uffff",
      },
    });
  });

  it("queryFunnelDays y queryFunnelItemDays usan la versión y paginan", async () => {
    const hash = itemHash("product", "arroz-1kg");
    mockSend
      .mockResolvedValueOnce({
        Items: [
          {
            SK: funnelDaySk("sale", 2, "2026-12-09"),
            day: "2026-12-09",
            s0: 4,
            s1: 2,
            s3: 1,
          },
        ],
        LastEvaluatedKey: { PK: "p", SK: "s" },
      })
      .mockResolvedValueOnce({
        Items: [
          {
            SK: funnelDaySk("sale", 2, "2026-12-10"),
            day: "2026-12-10",
            s0: 1,
          },
        ],
      })
      .mockResolvedValueOnce({
        Items: [
          {
            SK: funnelItemDaySk("sale", 2, "2026-12-09", hash),
            day: "2026-12-09",
            count: 1,
            itemId: "arroz-1kg",
            itemType: "product",
            itemName: "Arroz 1 kg",
          },
        ],
      });

    const days = await queryFunnelDays(
      "t1",
      "g-1",
      "sale",
      2,
      "2026-12-09",
      "2026-12-15",
    );
    const items = await queryFunnelItemDays(
      "t1",
      "g-1",
      "sale",
      2,
      "2026-12-09",
      "2026-12-15",
    );

    expect(days).toEqual([
      { day: "2026-12-09", steps: [4, 2, 0, 1, 0, 0, 0, 0] },
      { day: "2026-12-10", steps: [1, 0, 0, 0, 0, 0, 0, 0] },
    ]);
    expect(items).toEqual([
      {
        day: "2026-12-09",
        hash,
        count: 1,
        itemId: "arroz-1kg",
        itemType: "product",
        itemName: "Arroz 1 kg",
      },
    ]);
    expect(mockSend).toHaveBeenCalledTimes(3);
    expect(commandInput(mockSend.mock.calls[0]![0])).toMatchObject({
      KeyConditionExpression: "PK = :pk AND SK BETWEEN :from AND :to",
      ExpressionAttributeValues: {
        ":pk": goalFunnelStatsPk("t1", "g-1"),
        ":from": "STATS#FD#sale#2#2026-12-09",
        ":to": "STATS#FD#sale#2#2026-12-15\uffff",
      },
    });
    expect(commandInput(mockSend.mock.calls[1]![0]).ExclusiveStartKey).toEqual({
      PK: "p",
      SK: "s",
    });
    expect(commandInput(mockSend.mock.calls[2]![0])).toMatchObject({
      ExpressionAttributeValues: {
        ":pk": goalFunnelStatsPk("t1", "g-1"),
        ":from": "STATS#FI#sale#2#2026-12-09#",
        ":to": "STATS#FI#sale#2#2026-12-15#\uffff",
      },
    });
  });
});
