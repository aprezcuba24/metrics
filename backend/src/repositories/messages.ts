import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import { MESSAGE_PREFIX, messageSk, tenantPk } from "../lib/keys.js";
import type { Message, UpdateMessageInput } from "../types/message.js";

function toMessage(item: Record<string, unknown>): Message {
  return {
    id: item.id as string,
    tenantId: item.tenantId as string,
    title: item.title as string,
    text: item.text as string,
    publishedAt: (item.publishedAt as string | null | undefined) ?? null,
    channelIds: (item.channelIds as string[]) ?? [],
    goalIds: (item.goalIds as string[]) ?? [],
    createdAt: item.createdAt as string,
    updatedAt: item.updatedAt as string,
  };
}

export async function putMessage(message: Message): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        PK: tenantPk(message.tenantId),
        SK: messageSk(message.id),
        ...message,
      },
      ConditionExpression: "attribute_not_exists(PK)",
    }),
  );
}

export async function getMessage(
  tenantId: string,
  id: string,
): Promise<Message | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: messageSk(id) },
    }),
  );
  return result.Item ? toMessage(result.Item) : null;
}

export async function listMessages(tenantId: string): Promise<Message[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: getTableName(),
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: {
        ":pk": tenantPk(tenantId),
        ":prefix": MESSAGE_PREFIX,
      },
    }),
  );
  return (result.Items ?? []).map(toMessage);
}

export async function updateMessage(
  tenantId: string,
  id: string,
  input: UpdateMessageInput,
  updatedAt: string,
): Promise<Message> {
  const result = await docClient.send(
    new UpdateCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: messageSk(id) },
      UpdateExpression:
        "SET title = :title, #text = :text, publishedAt = :publishedAt, channelIds = :channelIds, goalIds = :goalIds, updatedAt = :updatedAt",
      ConditionExpression: "attribute_exists(PK)",
      ExpressionAttributeNames: { "#text": "text" },
      ExpressionAttributeValues: {
        ":title": input.title,
        ":text": input.text,
        ":publishedAt": input.publishedAt ?? null,
        ":channelIds": input.channelIds,
        ":goalIds": input.goalIds,
        ":updatedAt": updatedAt,
      },
      ReturnValues: "ALL_NEW",
    }),
  );
  return toMessage(result.Attributes!);
}

export async function deleteMessage(
  tenantId: string,
  id: string,
): Promise<void> {
  await docClient.send(
    new DeleteCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: messageSk(id) },
      ConditionExpression: "attribute_exists(PK)",
    }),
  );
}
