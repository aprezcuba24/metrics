import {
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import {
  APIKEY_PREFIX,
  META_SK,
  apiKeyLookupPk,
  apiKeySk,
  tenantPk,
} from "../lib/keys.js";
import type { ApiKeyRecord } from "../types/apiKey.js";

function toRecord(item: Record<string, unknown>): ApiKeyRecord {
  return {
    id: item.id as string,
    tenantId: item.tenantId as string,
    name: item.name as string,
    prefix: item.prefix as string,
    keyHash: item.keyHash as string,
    createdAt: item.createdAt as string,
  };
}

export async function listApiKeys(tenantId: string): Promise<ApiKeyRecord[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: getTableName(),
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: {
        ":pk": tenantPk(tenantId),
        ":prefix": APIKEY_PREFIX,
      },
    }),
  );
  return (result.Items ?? []).map(toRecord);
}

export async function getApiKey(
  tenantId: string,
  id: string,
): Promise<ApiKeyRecord | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: apiKeySk(id) },
    }),
  );
  return result.Item ? toRecord(result.Item) : null;
}

export async function getTenantIdByApiKeyHash(
  keyHash: string,
): Promise<string | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: { PK: apiKeyLookupPk(keyHash), SK: META_SK },
    }),
  );
  return (result.Item?.tenantId as string | undefined) ?? null;
}

export async function putApiKey(record: ApiKeyRecord): Promise<void> {
  const tableName = getTableName();
  await docClient.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: tableName,
            Item: {
              PK: tenantPk(record.tenantId),
              SK: apiKeySk(record.id),
              ...record,
            },
            ConditionExpression: "attribute_not_exists(PK)",
          },
        },
        {
          Put: {
            TableName: tableName,
            Item: {
              PK: apiKeyLookupPk(record.keyHash),
              SK: META_SK,
              tenantId: record.tenantId,
              keyId: record.id,
            },
            ConditionExpression: "attribute_not_exists(PK)",
          },
        },
      ],
    }),
  );
}

export async function deleteApiKey(
  tenantId: string,
  id: string,
  keyHash: string,
): Promise<void> {
  const tableName = getTableName();
  await docClient.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Delete: {
            TableName: tableName,
            Key: { PK: tenantPk(tenantId), SK: apiKeySk(id) },
            ConditionExpression: "attribute_exists(PK)",
          },
        },
        {
          Delete: {
            TableName: tableName,
            Key: { PK: apiKeyLookupPk(keyHash), SK: META_SK },
            ConditionExpression: "attribute_exists(PK)",
          },
        },
      ],
    }),
  );
}
