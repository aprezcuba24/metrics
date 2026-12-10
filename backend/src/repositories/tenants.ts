import {
  GetCommand,
  PutCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import {
  localUserPk,
  META_SK,
  publicKeyLookupPk,
  tenantPk,
} from "../lib/keys.js";
import type { Tenant } from "../types/tenant.js";

function toTenant(item: Record<string, unknown>): Tenant {
  return {
    tenantId: item.tenantId as string,
    name: item.name as string,
    ownerEmail: item.ownerEmail as string,
    salt: item.salt as string,
    publicKey: item.publicKey as string,
    allowedOrigins: (item.allowedOrigins as string[]) ?? [],
    createdAt: item.createdAt as string,
  };
}

export async function putTenant(tenant: Tenant): Promise<void> {
  const tableName = getTableName();
  await docClient.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: tableName,
            Item: {
              PK: tenantPk(tenant.tenantId),
              SK: META_SK,
              ...tenant,
            },
            ConditionExpression: "attribute_not_exists(PK)",
          },
        },
        {
          Put: {
            TableName: tableName,
            Item: {
              PK: publicKeyLookupPk(tenant.publicKey),
              SK: META_SK,
              tenantId: tenant.tenantId,
              publicKey: tenant.publicKey,
            },
            ConditionExpression: "attribute_not_exists(PK)",
          },
        },
      ],
    }),
  );
}

export async function getTenant(tenantId: string): Promise<Tenant | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: {
        PK: tenantPk(tenantId),
        SK: META_SK,
      },
    }),
  );

  return result.Item ? toTenant(result.Item) : null;
}

export async function getTenantIdByPublicKey(
  publicKey: string,
): Promise<string | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: {
        PK: publicKeyLookupPk(publicKey),
        SK: META_SK,
      },
    }),
  );

  return (result.Item?.tenantId as string | undefined) ?? null;
}

export async function updateAllowedOrigins(
  tenantId: string,
  allowedOrigins: string[],
): Promise<Tenant | null> {
  try {
    const result = await docClient.send(
      new UpdateCommand({
        TableName: getTableName(),
        Key: {
          PK: tenantPk(tenantId),
          SK: META_SK,
        },
        UpdateExpression: "SET allowedOrigins = :origins",
        ConditionExpression: "attribute_exists(PK)",
        ExpressionAttributeValues: {
          ":origins": allowedOrigins,
        },
        ReturnValues: "ALL_NEW",
      }),
    );

    return result.Attributes ? toTenant(result.Attributes) : null;
  } catch (err) {
    if ((err as { name?: string }).name === "ConditionalCheckFailedException") {
      return null;
    }
    throw err;
  }
}

export async function getLocalUserTenantId(
  email: string,
): Promise<string | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: {
        PK: localUserPk(email),
        SK: META_SK,
      },
    }),
  );

  return (result.Item?.tenantId as string | undefined) ?? null;
}

export async function putLocalUserTenantId(
  email: string,
  tenantId: string,
): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        PK: localUserPk(email),
        SK: META_SK,
        email: email.toLowerCase(),
        tenantId,
      },
    }),
  );
}
