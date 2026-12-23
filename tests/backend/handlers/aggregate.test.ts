import { marshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBStreamEvent } from "aws-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler, isAggregatableSk } from "../../../backend/src/handlers/aggregate.js";

const mockAggregateEvent = vi.fn();
const mockAggregateEntry = vi.fn();
const mockAggregateGoalEvent = vi.fn();

vi.mock("../../../backend/src/services/aggregate.js", () => ({
  aggregateEvent: (...args: unknown[]) => mockAggregateEvent(...args),
  aggregateEntry: (...args: unknown[]) => mockAggregateEntry(...args),
  aggregateGoalEvent: (...args: unknown[]) => mockAggregateGoalEvent(...args),
}));

function makeRecord(
  item: Record<string, unknown>,
  options: { eventName?: "INSERT" | "MODIFY" | "REMOVE"; seq?: string } = {},
) {
  return {
    eventID: options.seq ?? "ev-1",
    eventName: options.eventName ?? "INSERT",
    dynamodb: {
      SequenceNumber: options.seq ?? "seq-1",
      NewImage: marshall(item) as Record<string, unknown>,
    },
  };
}

describe("isAggregatableSk", () => {
  it("acepta solo prefijos de eventos crudos", () => {
    expect(isAggregatableSk("CLICK#2026#1")).toBe(true);
    expect(isAggregatableSk("PREVIEW#2026#1")).toBe(true);
    expect(isAggregatableSk("VISIT#2026#1")).toBe(true);
    expect(isAggregatableSk("CONV#2026#1")).toBe(true);
    expect(isAggregatableSk("ENTRY#2026#1")).toBe(true);
    expect(isAggregatableSk("EVENT#2026#1")).toBe(true);
    expect(isAggregatableSk("JOURNEY#g-1#sale#1")).toBe(false);
    expect(isAggregatableSk("STATS#TOTAL")).toBe(false);
    expect(isAggregatableSk("STATS#ED#2026-12-09#event#share")).toBe(false);
    expect(isAggregatableSk("VISITOR#abc")).toBe(false);
  });
});

describe("aggregate handler", () => {
  beforeEach(() => {
    mockAggregateEvent.mockReset();
    mockAggregateEntry.mockReset();
    mockAggregateGoalEvent.mockReset();
  });

  it("deserializa NewImage, ignora MODIFY y no-eventos, y procesa INSERT válidos", async () => {
    mockAggregateEvent.mockResolvedValue("applied");

    const event = {
      Records: [
        makeRecord(
          {
            PK: "TENANT#t1#LINK#c1",
            SK: "CLICK#2026-12-09T15:00:00.000Z#1",
            type: "click",
            tenantId: "t1",
            code: "c1",
            messageId: "m1",
            channelId: "ch1",
            goalId: "g1",
            goalType: "whatsapp_group",
            ts: "2026-12-09T15:00:00.000Z",
            visitorHash: "h1",
          },
          { seq: "100" },
        ),
        makeRecord(
          {
            PK: "TENANT#t1#LINK#c1",
            SK: "STATS#TOTAL",
            type: "click",
            tenantId: "t1",
            code: "c1",
            ts: "2026-12-09T15:00:00.000Z",
          },
          { seq: "101" },
        ),
        makeRecord(
          {
            PK: "TENANT#t1#LINK#c1",
            SK: "CLICK#2026-12-09T15:00:00.000Z#2",
            type: "click",
            tenantId: "t1",
            code: "c1",
            ts: "2026-12-09T15:00:00.000Z",
          },
          { eventName: "MODIFY", seq: "102" },
        ),
      ],
    } as unknown as DynamoDBStreamEvent;

    const result = await handler(event);
    expect(result.batchItemFailures).toEqual([]);
    expect(mockAggregateEvent).toHaveBeenCalledTimes(1);
    expect(mockAggregateEvent).toHaveBeenCalledWith(
      expect.objectContaining({ code: "c1", type: "click" }),
    );
  });

  it("enruta los eventos ENTRY a aggregateEntry sin exigir code", async () => {
    mockAggregateEntry.mockResolvedValue("applied");

    const event = {
      Records: [
        makeRecord(
          {
            PK: "TENANT#t1#ENTRIES",
            SK: "ENTRY#2026-12-09T15:00:00.000Z#1",
            type: "entry",
            tenantId: "t1",
            visitorId: "v1",
            path: "/producto/arroz-1kg",
            viaMessage: false,
            ts: "2026-12-09T15:00:00.000Z",
          },
          { seq: "300" },
        ),
      ],
    } as unknown as DynamoDBStreamEvent;

    const result = await handler(event);
    expect(result.batchItemFailures).toEqual([]);
    expect(mockAggregateEntry).toHaveBeenCalledWith(
      expect.objectContaining({ path: "/producto/arroz-1kg", tenantId: "t1" }),
    );
    expect(mockAggregateEvent).not.toHaveBeenCalled();
    expect(mockAggregateGoalEvent).not.toHaveBeenCalled();
  });

  it("enruta EVENT# a aggregateGoalEvent sin exigir code", async () => {
    mockAggregateGoalEvent.mockResolvedValue("applied");

    const event = {
      Records: [
        makeRecord(
          {
            PK: "TENANT#t1#VISITOR#v1",
            SK: "EVENT#2026-12-09T15:00:00.000Z#1",
            type: "event",
            tenantId: "t1",
            visitorId: "v1",
            siteKey: "goal:g-1",
            name: "share",
            ts: "2026-12-09T15:00:00.000Z",
          },
          { seq: "400" },
        ),
        makeRecord(
          {
            PK: "TENANT#t1#VISITOR#v1",
            SK: "EVENT#2026-12-09T15:01:00.000Z#2",
            type: "conversion",
            tenantId: "t1",
            visitorId: "v1",
            siteKey: "goal:g-1",
            name: "purchase",
            value: 24.5,
            ts: "2026-12-09T15:01:00.000Z",
          },
          { seq: "401" },
        ),
      ],
    } as unknown as DynamoDBStreamEvent;

    const result = await handler(event);
    expect(result.batchItemFailures).toEqual([]);
    expect(mockAggregateGoalEvent).toHaveBeenCalledTimes(2);
    expect(mockAggregateGoalEvent).toHaveBeenCalledWith(
      expect.objectContaining({ name: "share", type: "event" }),
    );
    expect(mockAggregateEvent).not.toHaveBeenCalled();
  });

  it("reporta en batchItemFailures solo los registros que fallan", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockAggregateEvent
      .mockResolvedValueOnce("applied")
      .mockRejectedValueOnce(new Error("boom"));

    const event = {
      Records: [
        makeRecord(
          {
            PK: "TENANT#t1#LINK#c1",
            SK: "VISIT#2026-12-09T15:00:00.000Z#1",
            type: "visit",
            tenantId: "t1",
            code: "c1",
            messageId: "m1",
            channelId: "ch1",
            goalId: "g1",
            goalType: "app",
            ts: "2026-12-09T15:00:00.000Z",
            visitorId: "v1",
          },
          { seq: "200" },
        ),
        makeRecord(
          {
            PK: "TENANT#t1#LINK#c1",
            SK: "CONV#2026-12-09T15:00:00.000Z#2",
            type: "conversion",
            tenantId: "t1",
            code: "c1",
            messageId: "m1",
            channelId: "ch1",
            goalId: "g1",
            goalType: "app",
            ts: "2026-12-09T15:00:00.000Z",
            visitorId: "v1",
            value: 10,
          },
          { seq: "201" },
        ),
      ],
    } as unknown as DynamoDBStreamEvent;

    const result = await handler(event);
    expect(result.batchItemFailures).toEqual([{ itemIdentifier: "201" }]);
    errorSpy.mockRestore();
  });

  it("si falla un EVENT#, no procesa los siguientes del mismo visitante", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockAggregateGoalEvent
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce("applied");

    const visitor = {
      PK: "TENANT#t1#VISITOR#v1",
      type: "event",
      tenantId: "t1",
      visitorId: "v1",
      siteKey: "goal:g-1",
      ts: "2026-12-09T15:00:00.000Z",
    };
    const event = {
      Records: [
        makeRecord(
          {
            ...visitor,
            SK: "EVENT#2026-12-09T15:00:00.000Z#1",
            name: "view_item",
          },
          { seq: "500" },
        ),
        makeRecord(
          {
            ...visitor,
            SK: "EVENT#2026-12-09T15:01:00.000Z#2",
            name: "purchase",
          },
          { seq: "501" },
        ),
        makeRecord(
          {
            PK: "TENANT#t1#VISITOR#v2",
            SK: "EVENT#2026-12-09T15:02:00.000Z#3",
            type: "event",
            tenantId: "t1",
            visitorId: "v2",
            siteKey: "goal:g-1",
            name: "view_item",
            ts: "2026-12-09T15:02:00.000Z",
          },
          { seq: "502" },
        ),
      ],
    } as unknown as DynamoDBStreamEvent;

    const result = await handler(event);
    expect(result.batchItemFailures).toEqual([
      { itemIdentifier: "500" },
      { itemIdentifier: "501" },
    ]);
    expect(mockAggregateGoalEvent).toHaveBeenCalledTimes(2);
    expect(mockAggregateGoalEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ visitorId: "v2" }),
    );
    errorSpy.mockRestore();
  });
});
