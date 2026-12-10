import { notFound } from "../lib/http.js";
import { newEntityId } from "../lib/ids.js";
import {
  deleteChannel,
  getChannel,
  listChannels,
  putChannel,
  updateChannel,
} from "../repositories/channels.js";
import type {
  Channel,
  CreateChannelInput,
  UpdateChannelInput,
} from "../types/channel.js";
import { assertNotReferenced } from "./references.js";

export async function listTenantChannels(tenantId: string): Promise<Channel[]> {
  return listChannels(tenantId);
}

export async function getTenantChannel(
  tenantId: string,
  id: string,
): Promise<Channel> {
  const channel = await getChannel(tenantId, id);
  if (!channel) {
    throw notFound("Canal no encontrado");
  }
  return channel;
}

export async function createTenantChannel(
  tenantId: string,
  input: CreateChannelInput,
): Promise<Channel> {
  const now = new Date().toISOString();
  const channel: Channel = {
    id: newEntityId(),
    tenantId,
    name: input.name,
    network: input.network,
    audienceSize: input.audienceSize,
    createdAt: now,
    updatedAt: now,
  };
  await putChannel(channel);
  return channel;
}

export async function updateTenantChannel(
  tenantId: string,
  id: string,
  input: UpdateChannelInput,
): Promise<Channel> {
  await getTenantChannel(tenantId, id);
  return updateChannel(tenantId, id, input, new Date().toISOString());
}

export async function deleteTenantChannel(
  tenantId: string,
  id: string,
): Promise<void> {
  await getTenantChannel(tenantId, id);
  await assertNotReferenced(tenantId, "channelIds", id, "canal");
  await deleteChannel(tenantId, id);
}
