import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import { funnelGoalPrefix, funnelSk, tenantPk } from "../lib/keys.js";
import type { Funnel, FunnelWindowDays } from "../types/funnel.js";

function toFunnel(item: Record<string, unknown>): Funnel {
  return {
    id: item.id as string,
    tenantId: item.tenantId as string,
    goalId: item.goalId as string,
    name: item.name as string,
    steps: item.steps as string[],
    windowDays: item.windowDays as FunnelWindowDays,
    active: item.active as boolean,
    version: item.version as number,
    createdAt: item.createdAt as string,
    updatedAt: item.updatedAt as string,
  };
}

export function isConditionalCheckFailed(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    (err as { name?: string }).name === "ConditionalCheckFailedException"
  );
}

export async function putFunnel(funnel: Funnel): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        PK: tenantPk(funnel.tenantId),
        SK: funnelSk(funnel.goalId, funnel.id),
        ...funnel,
      },
      ConditionExpression: "attribute_not_exists(PK)",
    }),
  );
}

export async function getFunnel(
  tenantId: string,
  goalId: string,
  id: string,
): Promise<Funnel | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: funnelSk(goalId, id) },
    }),
  );
  return result.Item ? toFunnel(result.Item) : null;
}

export async function listFunnels(
  tenantId: string,
  goalId: string,
): Promise<Funnel[]> {
  const items: Funnel[] = [];
  let exclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const result = await docClient.send(
      new QueryCommand({
        TableName: getTableName(),
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: {
          ":pk": tenantPk(tenantId),
          ":prefix": funnelGoalPrefix(goalId),
        },
        ExclusiveStartKey: exclusiveStartKey,
      }),
    );
    for (const item of result.Items ?? []) {
      items.push(toFunnel(item));
    }
    exclusiveStartKey = result.LastEvaluatedKey;
  } while (exclusiveStartKey);
  return items;
}

export async function updateFunnel(
  funnel: Funnel,
  expectedUpdatedAt: string,
): Promise<Funnel> {
  const result = await docClient.send(
    new UpdateCommand({
      TableName: getTableName(),
      Key: {
        PK: tenantPk(funnel.tenantId),
        SK: funnelSk(funnel.goalId, funnel.id),
      },
      UpdateExpression:
        "SET #name = :name, steps = :steps, windowDays = :windowDays, active = :active, version = :version, updatedAt = :updatedAt",
      ConditionExpression:
        "attribute_exists(PK) AND updatedAt = :expectedUpdatedAt",
      ExpressionAttributeNames: { "#name": "name" },
      ExpressionAttributeValues: {
        ":name": funnel.name,
        ":steps": funnel.steps,
        ":windowDays": funnel.windowDays,
        ":active": funnel.active,
        ":version": funnel.version,
        ":updatedAt": funnel.updatedAt,
        ":expectedUpdatedAt": expectedUpdatedAt,
      },
      ReturnValues: "ALL_NEW",
    }),
  );
  return toFunnel(result.Attributes!);
}

export async function deleteFunnelsByGoal(
  tenantId: string,
  goalId: string,
): Promise<void> {
  const funnels = await listFunnels(tenantId, goalId);
  for (const funnel of funnels) {
    await docClient.send(
      new DeleteCommand({
        TableName: getTableName(),
        Key: { PK: tenantPk(tenantId), SK: funnelSk(goalId, funnel.id) },
      }),
    );
  }
}
