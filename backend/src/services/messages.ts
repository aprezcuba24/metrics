import { HttpError, notFound } from "../lib/http.js";
import { newEntityId } from "../lib/ids.js";
import { listChannels } from "../repositories/channels.js";
import { listGoals } from "../repositories/goals.js";
import {
  deleteMessage,
  getMessage,
  listMessages,
  putMessage,
  updateMessage,
} from "../repositories/messages.js";
import type {
  CreateMessageInput,
  Message,
  UpdateMessageInput,
} from "../types/message.js";

async function assertReferencesExist(
  tenantId: string,
  channelIds: string[],
  goalIds: string[],
): Promise<void> {
  const [channels, goals] = await Promise.all([
    listChannels(tenantId),
    listGoals(tenantId),
  ]);
  const validChannels = new Set(channels.map((c) => c.id));
  const validGoals = new Set(goals.map((g) => g.id));

  if (channelIds.some((id) => !validChannels.has(id))) {
    throw new HttpError(400, "Alguno de los canales seleccionados no existe");
  }
  if (goalIds.some((id) => !validGoals.has(id))) {
    throw new HttpError(400, "Alguno de los objetivos seleccionados no existe");
  }
}

export async function listTenantMessages(tenantId: string): Promise<Message[]> {
  return listMessages(tenantId);
}

export async function getTenantMessage(
  tenantId: string,
  id: string,
): Promise<Message> {
  const message = await getMessage(tenantId, id);
  if (!message) {
    throw notFound("Mensaje no encontrado");
  }
  return message;
}

export async function createTenantMessage(
  tenantId: string,
  input: CreateMessageInput,
): Promise<Message> {
  await assertReferencesExist(tenantId, input.channelIds, input.goalIds);
  const now = new Date().toISOString();
  const message: Message = {
    id: newEntityId(),
    tenantId,
    title: input.title,
    text: input.text,
    publishedAt: input.publishedAt ?? null,
    channelIds: input.channelIds,
    goalIds: input.goalIds,
    createdAt: now,
    updatedAt: now,
  };
  await putMessage(message);
  return message;
}

export async function updateTenantMessage(
  tenantId: string,
  id: string,
  input: UpdateMessageInput,
): Promise<Message> {
  await getTenantMessage(tenantId, id);
  await assertReferencesExist(tenantId, input.channelIds, input.goalIds);
  return updateMessage(tenantId, id, input, new Date().toISOString());
}

export async function deleteTenantMessage(
  tenantId: string,
  id: string,
): Promise<void> {
  await getTenantMessage(tenantId, id);
  await deleteMessage(tenantId, id);
}
