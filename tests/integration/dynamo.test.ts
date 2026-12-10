import { DeleteCommand, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { beforeAll, describe, expect, it } from "vitest";
import { ensureLocalTable } from "../../backend/scripts/create-local-table";
import { createDocClient } from "../../backend/src/lib/dynamo";

const ENDPOINT = process.env.DYNAMODB_ENDPOINT || "http://localhost:8000";

describe("DynamoDB Local integration", () => {
  const docClient = createDocClient(ENDPOINT);
  let tableName: string;

  beforeAll(async () => {
    tableName = await ensureLocalTable({ endpoint: ENDPOINT, stage: "local" });
  });

  it("writes, reads, and deletes an item in metrics-local", async () => {
    const key = { PK: "TEST#integration", SK: `ITEM#${Date.now()}` };

    await docClient.send(
      new PutCommand({
        TableName: tableName,
        Item: { ...key, value: "ok" },
      }),
    );

    const result = await docClient.send(
      new GetCommand({
        TableName: tableName,
        Key: key,
      }),
    );

    expect(result.Item).toEqual({ ...key, value: "ok" });

    await docClient.send(
      new DeleteCommand({
        TableName: tableName,
        Key: key,
      }),
    );
  });
});
