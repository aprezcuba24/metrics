import type { Message, MessageInput } from "../../types/message";
import { apiFetch } from "./client";

export async function listMessages(): Promise<Message[]> {
  const data = await apiFetch<{ items: Message[] }>("/v1/messages");
  return data.items;
}

export function createMessage(input: MessageInput): Promise<Message> {
  return apiFetch<Message>("/v1/messages", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateMessage(
  id: string,
  input: MessageInput,
): Promise<Message> {
  return apiFetch<Message>(`/v1/messages/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteMessage(id: string): Promise<void> {
  return apiFetch<void>(`/v1/messages/${id}`, { method: "DELETE" });
}
