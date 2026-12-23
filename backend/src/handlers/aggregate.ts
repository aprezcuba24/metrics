import type { AttributeValue } from "@aws-sdk/client-dynamodb";
import { unmarshall } from "@aws-sdk/util-dynamodb";
import type {
  DynamoDBBatchItemFailure,
  DynamoDBBatchResponse,
  DynamoDBStreamEvent,
} from "aws-lambda";
import {
  CLICK_PREFIX,
  CONVERSION_PREFIX,
  ENTRY_PREFIX,
  GOAL_EVENT_PREFIX,
  PREVIEW_PREFIX,
  VISIT_PREFIX,
} from "../lib/keys.js";
import {
  aggregateEntry,
  aggregateEvent,
  aggregateGoalEvent,
} from "../services/aggregate.js";
import {
  beginFunnelBatchCache,
  endFunnelBatchCache,
} from "../services/funnels.js";
import type {
  AggregatableEntry,
  AggregatableEvent,
  AggregatableGoalEvent,
} from "../types/stats.js";

const EVENT_SK_PREFIXES = [
  CLICK_PREFIX,
  PREVIEW_PREFIX,
  VISIT_PREFIX,
  CONVERSION_PREFIX,
  ENTRY_PREFIX,
  GOAL_EVENT_PREFIX,
];

export function isAggregatableSk(sk: string): boolean {
  return EVENT_SK_PREFIXES.some((prefix) => sk.startsWith(prefix));
}

function parseAggregatableEntry(
  image: Record<string, unknown>,
): AggregatableEntry | null {
  if (
    typeof image.PK !== "string" ||
    typeof image.SK !== "string" ||
    !image.SK.startsWith(ENTRY_PREFIX) ||
    image.type !== "entry" ||
    typeof image.tenantId !== "string" ||
    typeof image.path !== "string" ||
    typeof image.ts !== "string"
  ) {
    return null;
  }
  return image as unknown as AggregatableEntry;
}

function parseAggregatableGoalEvent(
  image: Record<string, unknown>,
): AggregatableGoalEvent | null {
  if (
    typeof image.PK !== "string" ||
    typeof image.SK !== "string" ||
    !image.SK.startsWith(GOAL_EVENT_PREFIX) ||
    (image.type !== "event" && image.type !== "conversion") ||
    typeof image.tenantId !== "string" ||
    typeof image.visitorId !== "string" ||
    typeof image.ts !== "string"
  ) {
    return null;
  }
  return image as unknown as AggregatableGoalEvent;
}

function parseAggregatableEvent(
  image: Record<string, unknown>,
): AggregatableEvent | null {
  if (
    typeof image.PK !== "string" ||
    typeof image.SK !== "string" ||
    !isAggregatableSk(image.SK) ||
    image.SK.startsWith(ENTRY_PREFIX) ||
    image.SK.startsWith(GOAL_EVENT_PREFIX) ||
    typeof image.type !== "string" ||
    typeof image.tenantId !== "string" ||
    typeof image.code !== "string" ||
    typeof image.ts !== "string"
  ) {
    return null;
  }

  return image as unknown as AggregatableEvent;
}

function recordId(record: DynamoDBStreamEvent["Records"][number]): string {
  return record.dynamodb?.SequenceNumber ?? record.eventID ?? "";
}

export async function handler(
  event: DynamoDBStreamEvent,
): Promise<DynamoDBBatchResponse> {
  const batchItemFailures: DynamoDBBatchItemFailure[] = [];
  const failedVisitors = new Set<string>();
  beginFunnelBatchCache();

  try {
    for (const record of event.Records) {
      if (record.eventName !== "INSERT" || !record.dynamodb?.NewImage) {
        continue;
      }

      const item = unmarshall(
        record.dynamodb.NewImage as Record<string, AttributeValue>,
      );
      const parsedEntry = parseAggregatableEntry(item);
      const parsedGoal = parsedEntry
        ? null
        : parseAggregatableGoalEvent(item);
      const parsed =
        parsedEntry || parsedGoal ? null : parseAggregatableEvent(item);
      if (!parsedEntry && !parsedGoal && !parsed) {
        continue;
      }

      if (parsedGoal && failedVisitors.has(parsedGoal.PK)) {
        const itemIdentifier = recordId(record);
        if (itemIdentifier) {
          batchItemFailures.push({ itemIdentifier });
        }
        continue;
      }

      try {
        if (parsedEntry) {
          await aggregateEntry(parsedEntry);
        } else if (parsedGoal) {
          await aggregateGoalEvent(parsedGoal);
        } else if (parsed) {
          await aggregateEvent(parsed);
        }
      } catch (err) {
        console.error("Error agregando evento del Stream", err);
        const itemIdentifier = recordId(record);
        if (itemIdentifier) {
          batchItemFailures.push({ itemIdentifier });
        }
        if (parsedGoal) {
          failedVisitors.add(parsedGoal.PK);
        }
      }
    }
  } finally {
    endFunnelBatchCache();
  }

  return { batchItemFailures };
}
