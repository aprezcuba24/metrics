import {
  GetCommand,
  PutCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import {
  attributionSk,
  clickSk,
  conversionSk,
  entriesPk,
  entrySk,
  linkEventsPk,
  previewSk,
  tenantPk,
  visitSk,
} from "../lib/keys.js";
import type {
  Attribution,
  ConversionEvent,
  EntryEvent,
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

export async function putConversion(event: ConversionEvent): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        PK: linkEventsPk(event.tenantId, event.code),
        SK: conversionSk(event.ts, event.id),
        ...event,
      },
    }),
  );
}
