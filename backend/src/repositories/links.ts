import {
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import {
  LINK_PREFIX,
  META_SK,
  linkLookupPk,
  linkSk,
  tenantPk,
} from "../lib/keys.js";
import type { GoalType } from "../types/goal.js";
import type { Link } from "../types/link.js";

function toLink(item: Record<string, unknown>): Link {
  return {
    code: item.code as string,
    tenantId: item.tenantId as string,
    messageId: item.messageId as string,
    channelId: item.channelId as string,
    goalId: item.goalId as string,
    goalType: item.goalType as GoalType,
    targetUrl: item.targetUrl as string,
    active: Boolean(item.active),
    createdAt: item.createdAt as string,
    updatedAt: item.updatedAt as string,
  };
}

export async function getLinkByCode(code: string): Promise<Link | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: {
        PK: linkLookupPk(code),
        SK: META_SK,
      },
    }),
  );
  return result.Item ? toLink(result.Item) : null;
}

export async function putLink(link: Link): Promise<void> {
  const tableName = getTableName();
  await docClient.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: tableName,
            Item: {
              PK: tenantPk(link.tenantId),
              SK: linkSk(link.code),
              ...link,
            },
            ConditionExpression: "attribute_not_exists(PK)",
          },
        },
        {
          Put: {
            TableName: tableName,
            Item: {
              PK: linkLookupPk(link.code),
              SK: META_SK,
              ...link,
            },
            ConditionExpression: "attribute_not_exists(PK)",
          },
        },
      ],
    }),
  );
}

async function queryTenantLinks(
  tenantId: string,
  filterAttr: "messageId" | "goalId",
  filterValue: string,
): Promise<Link[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: getTableName(),
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      FilterExpression: `${filterAttr} = :filterValue`,
      ExpressionAttributeValues: {
        ":pk": tenantPk(tenantId),
        ":prefix": LINK_PREFIX,
        ":filterValue": filterValue,
      },
    }),
  );
  return (result.Items ?? []).map(toLink);
}

export async function listTenantLinks(tenantId: string): Promise<Link[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: getTableName(),
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: {
        ":pk": tenantPk(tenantId),
        ":prefix": LINK_PREFIX,
      },
    }),
  );
  return (result.Items ?? []).map(toLink);
}

export async function listLinksByMessage(
  tenantId: string,
  messageId: string,
): Promise<Link[]> {
  return queryTenantLinks(tenantId, "messageId", messageId);
}

export async function listLinksByGoal(
  tenantId: string,
  goalId: string,
): Promise<Link[]> {
  return queryTenantLinks(tenantId, "goalId", goalId);
}

async function updateBothLinkItems(
  tenantId: string,
  code: string,
  updateExpression: string,
  expressionAttributeValues: Record<string, unknown>,
): Promise<void> {
  const tableName = getTableName();
  await docClient.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: tableName,
            Key: { PK: tenantPk(tenantId), SK: linkSk(code) },
            UpdateExpression: updateExpression,
            ConditionExpression: "attribute_exists(PK)",
            ExpressionAttributeValues: expressionAttributeValues,
          },
        },
        {
          Update: {
            TableName: tableName,
            Key: { PK: linkLookupPk(code), SK: META_SK },
            UpdateExpression: updateExpression,
            ConditionExpression: "attribute_exists(PK)",
            ExpressionAttributeValues: expressionAttributeValues,
          },
        },
      ],
    }),
  );
}

export async function setLinkActive(
  tenantId: string,
  code: string,
  active: boolean,
  updatedAt: string,
): Promise<void> {
  await updateBothLinkItems(
    tenantId,
    code,
    "SET active = :active, updatedAt = :updatedAt",
    { ":active": active, ":updatedAt": updatedAt },
  );
}

export async function updateLinkTarget(
  tenantId: string,
  code: string,
  targetUrl: string,
  updatedAt: string,
): Promise<void> {
  await updateBothLinkItems(
    tenantId,
    code,
    "SET targetUrl = :targetUrl, updatedAt = :updatedAt",
    { ":targetUrl": targetUrl, ":updatedAt": updatedAt },
  );
}
