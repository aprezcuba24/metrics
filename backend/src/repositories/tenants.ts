import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import { localUserPk, META_SK, tenantPk } from "../lib/keys.js";
import type { Tenant } from "../types/tenant.js";

export async function putTenant(tenant: Tenant): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        PK: tenantPk(tenant.tenantId),
        SK: META_SK,
        ...tenant,
      },
      ConditionExpression: "attribute_not_exists(PK)",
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

  if (!result.Item) {
    return null;
  }

  return {
    tenantId: result.Item.tenantId as string,
    name: result.Item.name as string,
    ownerEmail: result.Item.ownerEmail as string,
    salt: result.Item.salt as string,
    publicKey: result.Item.publicKey as string,
    allowedOrigins: (result.Item.allowedOrigins as string[]) ?? [],
    createdAt: result.Item.createdAt as string,
  };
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
