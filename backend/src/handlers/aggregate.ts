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
  PREVIEW_PREFIX,
  VISIT_PREFIX,
} from "../lib/keys.js";
import { aggregateEvent } from "../services/aggregate.js";
import type { AggregatableEvent } from "../types/stats.js";

const EVENT_SK_PREFIXES = [
  CLICK_PREFIX,
  PREVIEW_PREFIX,
  VISIT_PREFIX,
  CONVERSION_PREFIX,
];

export function isAggregatableSk(sk: string): boolean {
  return EVENT_SK_PREFIXES.some((prefix) => sk.startsWith(prefix));
}

function parseAggregatableEvent(
  image: Record<string, unknown>,
): AggregatableEvent | null {
  if (
    typeof image.PK !== "string" ||
    typeof image.SK !== "string" ||
    !isAggregatableSk(image.SK) ||
    typeof image.type !== "string" ||
    typeof image.tenantId !== "string" ||
    typeof image.code !== "string" ||
    typeof image.ts !== "string"
  ) {
    return null;
  }

  return image as unknown as AggregatableEvent;
}

export async function handler(
  event: DynamoDBStreamEvent,
): Promise<DynamoDBBatchResponse> {
  const batchItemFailures: DynamoDBBatchItemFailure[] = [];

  for (const record of event.Records) {
    if (record.eventName !== "INSERT" || !record.dynamodb?.NewImage) {
      continue;
    }

    const item = unmarshall(
      record.dynamodb.NewImage as Record<string, AttributeValue>,
    );
    const parsed = parseAggregatableEvent(item);
    if (!parsed) {
      continue;
    }

    try {
      await aggregateEvent(parsed);
    } catch (err) {
      console.error("Error agregando evento del Stream", err);
      const itemIdentifier =
        record.dynamodb.SequenceNumber ?? record.eventID ?? "";
      if (itemIdentifier) {
        batchItemFailures.push({ itemIdentifier });
      }
    }
  }

  return { batchItemFailures };
}
