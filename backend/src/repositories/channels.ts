import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import { CHANNEL_PREFIX, channelSk, tenantPk } from "../lib/keys.js";
import type { Channel, ChannelNetwork, UpdateChannelInput } from "../types/channel.js";

function toChannel(item: Record<string, unknown>): Channel {
  return {
    id: item.id as string,
    tenantId: item.tenantId as string,
    name: item.name as string,
    network: item.network as ChannelNetwork,
    audienceSize: item.audienceSize as number,
    createdAt: item.createdAt as string,
    updatedAt: item.updatedAt as string,
  };
}

export async function putChannel(channel: Channel): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        PK: tenantPk(channel.tenantId),
        SK: channelSk(channel.id),
        ...channel,
      },
      ConditionExpression: "attribute_not_exists(PK)",
    }),
  );
}

export async function getChannel(
  tenantId: string,
  id: string,
): Promise<Channel | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: channelSk(id) },
    }),
  );
  return result.Item ? toChannel(result.Item) : null;
}

export async function listChannels(tenantId: string): Promise<Channel[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: getTableName(),
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: {
        ":pk": tenantPk(tenantId),
        ":prefix": CHANNEL_PREFIX,
      },
    }),
  );
  return (result.Items ?? []).map(toChannel);
}

export async function updateChannel(
  tenantId: string,
  id: string,
  input: UpdateChannelInput,
  updatedAt: string,
): Promise<Channel> {
  const result = await docClient.send(
    new UpdateCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: channelSk(id) },
      UpdateExpression:
        "SET #name = :name, #network = :network, audienceSize = :audienceSize, updatedAt = :updatedAt",
      ConditionExpression: "attribute_exists(PK)",
      ExpressionAttributeNames: { "#name": "name", "#network": "network" },
      ExpressionAttributeValues: {
        ":name": input.name,
        ":network": input.network,
        ":audienceSize": input.audienceSize,
        ":updatedAt": updatedAt,
      },
      ReturnValues: "ALL_NEW",
    }),
  );
  return toChannel(result.Attributes!);
}

export async function deleteChannel(
  tenantId: string,
  id: string,
): Promise<void> {
  await docClient.send(
    new DeleteCommand({
      TableName: getTableName(),
      Key: { PK: tenantPk(tenantId), SK: channelSk(id) },
      ConditionExpression: "attribute_exists(PK)",
    }),
  );
}
