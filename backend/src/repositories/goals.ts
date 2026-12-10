import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import { GOAL_PREFIX, goalSk, tenantPk } from "../lib/keys.js";
import type { Goal, GoalType, UpdateGoalInput } from "../types/goal.js";

function toGoal(item: Record<string, unknown>): Goal {
  return {
    id: item.id as string,
    tenantId: item.tenantId as string,
    name: item.name as string,
    type: item.type as GoalType,
    url: item.url as string,
    createdAt: item.createdAt as string,
    updatedAt: item.updatedAt as string,
  };
}

export async function putGoal(goal: Goal): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        PK: tenantPk(goal.tenantId),
        SK: goalSk(goal.id),
        ...goal,
      },
      ConditionExpression: "attribute_not_exists(PK)",
    }),
  );
}

export async function getGoal(
  tenantId: string,
  id: string,
): Promise<Goal | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: goalSk(id) },
    }),
  );
  return result.Item ? toGoal(result.Item) : null;
}

export async function listGoals(tenantId: string): Promise<Goal[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: getTableName(),
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: {
        ":pk": tenantPk(tenantId),
        ":prefix": GOAL_PREFIX,
      },
    }),
  );
  return (result.Items ?? []).map(toGoal);
}

export async function updateGoal(
  tenantId: string,
  id: string,
  input: UpdateGoalInput,
  updatedAt: string,
): Promise<Goal> {
  const result = await docClient.send(
    new UpdateCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: goalSk(id) },
      UpdateExpression:
        "SET #name = :name, #type = :type, #url = :url, updatedAt = :updatedAt",
      ConditionExpression: "attribute_exists(PK)",
      ExpressionAttributeNames: {
        "#name": "name",
        "#type": "type",
        "#url": "url",
      },
      ExpressionAttributeValues: {
        ":name": input.name,
        ":type": input.type,
        ":url": input.url,
        ":updatedAt": updatedAt,
      },
      ReturnValues: "ALL_NEW",
    }),
  );
  return toGoal(result.Attributes!);
}

export async function deleteGoal(tenantId: string, id: string): Promise<void> {
  await docClient.send(
    new DeleteCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: goalSk(id) },
      ConditionExpression: "attribute_exists(PK)",
    }),
  );
}
