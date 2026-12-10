import type { Channel, ChannelInput } from "../../types/channel";
import { apiFetch } from "./client";

export async function listChannels(): Promise<Channel[]> {
  const data = await apiFetch<{ items: Channel[] }>("/v1/channels");
  return data.items;
}

export function createChannel(input: ChannelInput): Promise<Channel> {
  return apiFetch<Channel>("/v1/channels", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateChannel(
  id: string,
  input: ChannelInput,
): Promise<Channel> {
  return apiFetch<Channel>(`/v1/channels/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteChannel(id: string): Promise<void> {
  return apiFetch<void>(`/v1/channels/${id}`, { method: "DELETE" });
}
