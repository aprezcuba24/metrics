import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import { clickSk, linkEventsPk, previewSk } from "../lib/keys.js";
import type { LinkEvent } from "../types/event.js";

export async function putLinkEvent(event: LinkEvent): Promise<void> {
  const sk =
    event.type === "preview"
      ? previewSk(event.ts, event.id)
      : clickSk(event.ts, event.id);

  await docClient.send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        PK: linkEventsPk(event.tenantId, event.code),
        SK: sk,
        ...event,
      },
    }),
  );
}
