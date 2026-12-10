import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

export function createDynamoClient(
  endpoint = process.env.DYNAMODB_ENDPOINT,
): DynamoDBClient {
  const region = process.env.AWS_REGION ?? "us-east-1";

  if (endpoint) {
    return new DynamoDBClient({
      region,
      endpoint,
      credentials: { accessKeyId: "local", secretAccessKey: "local" },
    });
  }

  return new DynamoDBClient({ region });
}

export function createDocClient(
  endpoint = process.env.DYNAMODB_ENDPOINT,
): DynamoDBDocumentClient {
  return DynamoDBDocumentClient.from(createDynamoClient(endpoint), {
    marshallOptions: { removeUndefinedValues: true },
  });
}

export const docClient = createDocClient();

export function getTableName(): string {
  return process.env.TABLE_NAME ?? "metrics-local";
}
