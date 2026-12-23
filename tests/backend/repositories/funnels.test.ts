import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GOAL_PREFIX,
  funnelSk,
  tenantPk,
} from "../../../backend/src/lib/keys.js";
import {
  listFunnels,
  putFunnel,
} from "../../../backend/src/repositories/funnels.js";
import { listGoals } from "../../../backend/src/repositories/goals.js";
import type { Funnel } from "../../../backend/src/types/funnel.js";

const mockSend = vi.fn();

vi.mock("../../../backend/src/lib/dynamo.js", () => ({
  docClient: { send: (...args: unknown[]) => mockSend(...args) },
  getTableName: () => "metrics-local",
}));

function commandInput(call: unknown): Record<string, unknown> {
  return (call as { input: Record<string, unknown> }).input;
}

const funnel: Funnel = {
  id: "sale",
  tenantId: "t-1",
  goalId: "g-app",
  name: "Venta",
  steps: ["view_item", "purchase"],
  windowDays: 7,
  active: true,
  version: 1,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("funnels repository", () => {
  beforeEach(() => {
    mockSend.mockReset();
  });

  it("guarda el embudo con clave FUNNEL y no con GOAL", async () => {
    mockSend.mockResolvedValue({});
    await putFunnel(funnel);
    const input = commandInput(mockSend.mock.calls[0]?.[0]);
    expect(input.Item).toMatchObject({
      PK: tenantPk("t-1"),
      SK: funnelSk("g-app", "sale"),
    });
    expect(
      String((input.Item as { SK: string }).SK).startsWith(GOAL_PREFIX),
    ).toBe(false);
  });

  it("lista solo el prefijo del objetivo", async () => {
    mockSend.mockResolvedValue({ Items: [] });
    await listFunnels("t-1", "g-app");
    const input = commandInput(mockSend.mock.calls[0]?.[0]);
    expect(input.ExpressionAttributeValues).toMatchObject({
      ":pk": tenantPk("t-1"),
      ":prefix": "FUNNEL#g-app#",
    });
  });

  it("listGoals sigue leyendo solo el prefijo GOAL", async () => {
    mockSend.mockResolvedValue({ Items: [] });
    await listGoals("t-1");
    const input = commandInput(mockSend.mock.calls[0]?.[0]);
    expect(input.ExpressionAttributeValues).toMatchObject({
      ":prefix": GOAL_PREFIX,
    });
  });
});
