import { DescribeTableCommand } from "@aws-sdk/client-dynamodb";
import {
  DescribeStreamCommand,
  DynamoDBStreamsClient,
  GetRecordsCommand,
  GetShardIteratorCommand,
} from "@aws-sdk/client-dynamodb-streams";
import type { DynamoDBRecord } from "aws-lambda";
import {
  handler as aggregateHandler,
  isAggregatableSk,
} from "../src/handlers/aggregate.js";
import { createDynamoClient, getTableName } from "../src/lib/dynamo.js";

const DEFAULT_ENDPOINT = "http://localhost:8000";
const POLL_INTERVAL_MS = 1000;

function createStreamsClient(endpoint: string): DynamoDBStreamsClient {
  return new DynamoDBStreamsClient({
    region: process.env.AWS_REGION ?? "us-east-1",
    endpoint,
    credentials: { accessKeyId: "local", secretAccessKey: "local" },
  });
}

async function getStreamArn(
  endpoint: string,
  tableName: string,
): Promise<string> {
  const ddb = createDynamoClient(endpoint);
  const res = await ddb.send(new DescribeTableCommand({ TableName: tableName }));
  const arn = res.Table?.LatestStreamArn;
  if (!arn) {
    throw new Error(`La tabla ${tableName} no tiene Stream habilitado`);
  }
  return arn;
}

async function runPoller(): Promise<void> {
  const endpoint = process.env.DYNAMODB_ENDPOINT || DEFAULT_ENDPOINT;
  const tableName = getTableName();
  const streamArn = await getStreamArn(endpoint, tableName);
  const streams = createStreamsClient(endpoint);
  const iterators = new Map<string, string | null>();

  console.log(`Escuchando Stream local de ${tableName}...`);

  let running = true;
  process.on("SIGINT", () => {
    running = false;
  });
  process.on("SIGTERM", () => {
    running = false;
  });

  while (running) {
    const desc = await streams.send(
      new DescribeStreamCommand({ StreamArn: streamArn }),
    );
    const shards = desc.StreamDescription?.Shards ?? [];

    for (const shard of shards) {
      const shardId = shard.ShardId;
      if (!shardId) continue;

      if (!iterators.has(shardId)) {
        const it = await streams.send(
          new GetShardIteratorCommand({
            StreamArn: streamArn,
            ShardId: shardId,
            ShardIteratorType: "LATEST",
          }),
        );
        iterators.set(shardId, it.ShardIterator ?? null);
      }

      const current = iterators.get(shardId);
      if (!current) continue;

      const res = await streams.send(
        new GetRecordsCommand({ ShardIterator: current, Limit: 25 }),
      );
      iterators.set(shardId, res.NextShardIterator ?? null);

      const records = (res.Records ?? []).filter((r) => {
        const sk = r.dynamodb?.Keys?.SK?.S;
        return r.eventName === "INSERT" && typeof sk === "string" && isAggregatableSk(sk);
      });

      if (records.length > 0) {
        const result = await aggregateHandler({
          Records: records as unknown as DynamoDBRecord[],
        });
        if (result.batchItemFailures.length > 0) {
          console.error("Fallos en lote de agregación:", result.batchItemFailures);
        }
      }
    }

    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
}

runPoller().catch((err) => {
  console.error("Error en local-streams:", err);
  process.exit(1);
});
