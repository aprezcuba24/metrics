import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CreateTableCommand,
  type CreateTableCommandInput,
  DescribeTableCommand,
  ResourceInUseException,
  ResourceNotFoundException,
} from "@aws-sdk/client-dynamodb";
import { parse } from "yaml";
import { createDynamoClient } from "../src/lib/dynamo";

const DEFAULT_ENDPOINT = "http://localhost:8000";

interface TableDefinitionFile {
  Resources: {
    MetricsTable: {
      Properties: CreateTableCommandInput & {
        TimeToLiveSpecification?: unknown;
      };
    };
  };
}

export function loadTableInput(stage = "local"): CreateTableCommandInput {
  const dir = fileURLToPath(new URL(".", import.meta.url));
  const filePath = resolve(dir, "../resources/dynamodb.yml");
  const raw = readFileSync(filePath, "utf8");
  const parsed = parse(raw) as TableDefinitionFile;
  const { TimeToLiveSpecification: _ttl, ...props } =
    parsed.Resources.MetricsTable.Properties;

  return {
    ...props,
    TableName: (props.TableName ?? "metrics-${sls:stage}").replace(
      "${sls:stage}",
      stage,
    ),
  };
}

async function waitForDynamo(
  client: ReturnType<typeof createDynamoClient>,
  tableName: string,
  retries = 15,
): Promise<boolean> {
  for (let i = 0; i < retries; i++) {
    try {
      await client.send(new DescribeTableCommand({ TableName: tableName }));
      return true;
    } catch (err) {
      if (err instanceof ResourceNotFoundException) {
        return false;
      }
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  return false;
}

export async function ensureLocalTable(options?: {
  endpoint?: string;
  stage?: string;
}): Promise<string> {
  const endpoint =
    options?.endpoint ?? (process.env.DYNAMODB_ENDPOINT || DEFAULT_ENDPOINT);
  const stage = options?.stage ?? process.env.STAGE ?? "local";
  const input = loadTableInput(stage);
  const tableName = input.TableName!;
  const client = createDynamoClient(endpoint);

  const exists = await waitForDynamo(client, tableName);
  if (exists) {
    return tableName;
  }

  try {
    await client.send(new CreateTableCommand(input));
  } catch (err) {
    if (!(err instanceof ResourceInUseException)) throw err;
  }

  return tableName;
}

const isMain =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  ensureLocalTable()
    .then((tableName) => {
      console.log(`Tabla lista: ${tableName}`);
    })
    .catch((err) => {
      console.error("Error creando la tabla local:", err);
      process.exit(1);
    });
}
