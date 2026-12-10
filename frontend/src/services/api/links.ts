import type { MessageLink } from "../../types/link";
import { apiFetch } from "./client";

export async function listMessageLinks(
  messageId: string,
): Promise<MessageLink[]> {
  const data = await apiFetch<{ items: MessageLink[] }>(
    `/v1/messages/${messageId}/links`,
  );
  return data.items;
}
