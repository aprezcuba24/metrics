import { TransactionCanceledException } from "@aws-sdk/client-dynamodb";
import {
  GetCommand,
  PutCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import { utcIso } from "../lib/events.js";
import {
  META_SK,
  attributionSk,
  clickSk,
  conversionSk,
  entriesPk,
  entrySk,
  goalEventSk,
  linkEventsPk,
  orderPk,
  previewSk,
  tenantPk,
  visitSk,
  visitorEventsPk,
} from "../lib/keys.js";
import type {
  Attribution,
  ConversionEvent,
  EntryEvent,
  GoalEvent,
  LinkEvent,
  VisitEvent,
} from "../types/event.js";

export async function putLinkEvent(event: LinkEvent): Promise<void> {
  const sk =
    event.type === "preview"
      ? previewSk(event.ts, event.id)
      : clickSk(event.ts, event.id);

  await docClient.send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        PK: linkEventsPk(event.tenantId, event.code),
        SK: sk,
        ...event,
      },
    }),
  );
}

export async function putVisitWithAttribution(
  event: VisitEvent,
  attribution: Attribution,
): Promise<void> {
  const tableName = getTableName();
  await docClient.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: tableName,
            Item: {
              PK: linkEventsPk(event.tenantId, event.code),
              SK: visitSk(event.ts, event.id),
              ...event,
            },
          },
        },
        {
          Put: {
            TableName: tableName,
            Item: {
              PK: tenantPk(attribution.tenantId),
              SK: attributionSk(attribution.visitorId),
              ...attribution,
            },
          },
        },
      ],
    }),
  );
}

export async function getAttribution(
  tenantId: string,
  visitorId: string,
): Promise<Attribution | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: {
        PK: tenantPk(tenantId),
        SK: attributionSk(visitorId),
      },
    }),
  );

  if (!result.Item) {
    return null;
  }

  return {
    tenantId: result.Item.tenantId as string,
    visitorId: result.Item.visitorId as string,
    code: result.Item.code as string,
    messageId: result.Item.messageId as string,
    channelId: result.Item.channelId as string,
    goalId: result.Item.goalId as string,
    updatedAt: result.Item.updatedAt as string,
  };
}

export async function putEntry(event: EntryEvent): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        PK: entriesPk(event.tenantId),
        SK: entrySk(event.ts, event.id),
        ...event,
      },
    }),
  );
}

function goalEventItem(event: GoalEvent) {
  return {
    PK: visitorEventsPk(event.tenantId, event.visitorId),
    SK: goalEventSk(utcIso(event.ts), event.id),
    ...event,
  };
}

function conversionItem(event: ConversionEvent) {
  return {
    PK: linkEventsPk(event.tenantId, event.code),
    SK: conversionSk(event.ts, event.id),
    ...event,
  };
}

function orderItem(event: GoalEvent) {
  return {
    PK: orderPk(
      event.tenantId,
      event.siteKey,
      event.type,
      event.name ?? "",
      event.orderId!,
    ),
    SK: META_SK,
    tenantId: event.tenantId,
    siteKey: event.siteKey,
    type: event.type,
    name: event.name ?? "",
    orderId: event.orderId,
    eventId: event.id,
    ts: event.ts,
    expiresAt: event.expiresAt,
  };
}

/**
 * Guarda el evento del objetivo, el CONV# si hay atribución y la marca
 * de compra si hay orderId. Un orderId ya visto no escribe nada.
 */
export async function putGoalEvent(
  event: GoalEvent,
  conversion?: ConversionEvent,
): Promise<"stored" | "duplicate"> {
  const tableName = getTableName();
  const eventPut = {
    Put: {
      TableName: tableName,
      Item: goalEventItem(event),
    },
  };
  const conversionPut = conversion
    ? {
        Put: {
          TableName: tableName,
          Item: conversionItem(conversion),
        },
      }
    : null;
  const orderPut = event.orderId
    ? {
        Put: {
          TableName: tableName,
          Item: orderItem(event),
          ConditionExpression: "attribute_not_exists(PK)",
        },
      }
    : null;

  if (!conversionPut && !orderPut) {
    await docClient.send(
      new PutCommand({
        TableName: tableName,
        Item: goalEventItem(event),
      }),
    );
    return "stored";
  }

  const transactItems = [
    eventPut,
    ...(conversionPut ? [conversionPut] : []),
    ...(orderPut ? [orderPut] : []),
  ];

  try {
    await docClient.send(
      new TransactWriteCommand({ TransactItems: transactItems }),
    );
    return "stored";
  } catch (err) {
    if (err instanceof TransactionCanceledException && orderPut) {
      const reasons = err.CancellationReasons ?? [];
      const orderIndex = transactItems.length - 1;
      if (reasons[orderIndex]?.Code === "ConditionalCheckFailed") {
        return "duplicate";
      }
    }
    throw err;
  }
}
