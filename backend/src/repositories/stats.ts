import { TransactionCanceledException } from "@aws-sdk/client-dynamodb";
import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import {
  linkEventsPk,
  statsHourSk,
  statsTotalSk,
  visitorSk,
} from "../lib/keys.js";
import type { StatsIncrement } from "../types/stats.js";

export type ApplyIncrementResult =
  | "applied"
  | "already_aggregated"
  | "visitor_exists";

export interface ApplyIncrementOptions {
  includeVisitor: boolean;
  nowIso: string;
}

function counterValues(inc: StatsIncrement, uniqueVisitors: number) {
  return {
    ":clicks": inc.clicks,
    ":previews": inc.previews,
    ":visits": inc.visits,
    ":uniqueVisitors": uniqueVisitors,
    ":conversions": inc.conversions,
    ":conversionValue": inc.conversionValue,
  };
}

function buildTotalUpdate(
  tableName: string,
  pk: string,
  inc: StatsIncrement,
  uniqueVisitors: number,
) {
  const setParts = [
    "tenantId = if_not_exists(tenantId, :tenantId)",
    "code = if_not_exists(code, :code)",
    "messageId = if_not_exists(messageId, :messageId)",
    "channelId = if_not_exists(channelId, :channelId)",
    "goalId = if_not_exists(goalId, :goalId)",
    "goalType = if_not_exists(goalType, :goalType)",
  ];

  const values: Record<string, unknown> = {
    ":tenantId": inc.tenantId,
    ":code": inc.code,
    ":messageId": inc.messageId,
    ":channelId": inc.channelId,
    ":goalId": inc.goalId,
    ":goalType": inc.goalType,
    ...counterValues(inc, uniqueVisitors),
  };

  if (inc.setsFirstEventAt) {
    setParts.push("firstEventAt = if_not_exists(firstEventAt, :ts)");
    values[":ts"] = inc.ts;
  }

  return {
    Update: {
      TableName: tableName,
      Key: { PK: pk, SK: statsTotalSk() },
      UpdateExpression:
        `SET ${setParts.join(", ")} ` +
        "ADD clicks :clicks, previews :previews, visits :visits, " +
        "uniqueVisitors :uniqueVisitors, conversions :conversions, " +
        "conversionValue :conversionValue",
      ExpressionAttributeValues: values,
    },
  };
}

function buildHourUpdate(
  tableName: string,
  pk: string,
  inc: StatsIncrement,
  uniqueVisitors: number,
) {
  return {
    Update: {
      TableName: tableName,
      Key: { PK: pk, SK: statsHourSk(inc.hour) },
      UpdateExpression:
        "SET tenantId = if_not_exists(tenantId, :tenantId), " +
        "code = if_not_exists(code, :code), " +
        "#h = if_not_exists(#h, :hour) " +
        "ADD clicks :clicks, previews :previews, visits :visits, " +
        "uniqueVisitors :uniqueVisitors, conversions :conversions, " +
        "conversionValue :conversionValue",
      ExpressionAttributeNames: { "#h": "hour" },
      ExpressionAttributeValues: {
        ":tenantId": inc.tenantId,
        ":code": inc.code,
        ":hour": inc.hour,
        ...counterValues(inc, uniqueVisitors),
      },
    },
  };
}

export async function applyStatsIncrement(
  inc: StatsIncrement,
  options: ApplyIncrementOptions,
): Promise<ApplyIncrementResult> {
  const tableName = getTableName();
  const pk = linkEventsPk(inc.tenantId, inc.code);
  const hasVisitorPut = Boolean(options.includeVisitor && inc.visitorKey);
  const uniqueVisitors = hasVisitorPut ? 1 : 0;

  const transactItems: NonNullable<
    ConstructorParameters<typeof TransactWriteCommand>[0]["TransactItems"]
  > = [
    {
      Update: {
        TableName: tableName,
        Key: { PK: inc.eventPk, SK: inc.eventSk },
        UpdateExpression: "SET aggregatedAt = :now",
        ConditionExpression:
          "attribute_exists(PK) AND attribute_not_exists(aggregatedAt)",
        ExpressionAttributeValues: { ":now": options.nowIso },
      },
    },
  ];

  if (hasVisitorPut && inc.visitorKey) {
    transactItems.push({
      Put: {
        TableName: tableName,
        Item: {
          PK: pk,
          SK: visitorSk(inc.visitorKey),
          tenantId: inc.tenantId,
          code: inc.code,
          visitorKey: inc.visitorKey,
          firstSeenAt: inc.ts,
          ...(inc.visitorExpiresAt !== undefined
            ? { expiresAt: inc.visitorExpiresAt }
            : {}),
        },
        ConditionExpression: "attribute_not_exists(PK)",
      },
    });
  }

  transactItems.push(buildTotalUpdate(tableName, pk, inc, uniqueVisitors));
  transactItems.push(buildHourUpdate(tableName, pk, inc, uniqueVisitors));

  try {
    await docClient.send(
      new TransactWriteCommand({ TransactItems: transactItems }),
    );
    return "applied";
  } catch (err) {
    if (err instanceof TransactionCanceledException) {
      const reasons = err.CancellationReasons ?? [];
      if (reasons[0]?.Code === "ConditionalCheckFailed") {
        return "already_aggregated";
      }
      if (hasVisitorPut && reasons[1]?.Code === "ConditionalCheckFailed") {
        return "visitor_exists";
      }
    }
    throw err;
  }
}
