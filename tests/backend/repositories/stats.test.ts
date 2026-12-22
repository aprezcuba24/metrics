import { TransactionCanceledException } from "@aws-sdk/client-dynamodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyGoalEvent } from "../../../backend/src/repositories/stats.js";
import type { GoalDayIncrement } from "../../../backend/src/types/stats.js";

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
});
