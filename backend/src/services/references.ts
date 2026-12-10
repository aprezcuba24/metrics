import { conflict } from "../lib/http.js";
import { listMessages } from "../repositories/messages.js";
import type { Message } from "../types/message.js";

export async function assertNotReferenced(
  tenantId: string,
  field: "channelIds" | "goalIds",
  id: string,
  entityLabel: string,
): Promise<void> {
  const messages = await listMessages(tenantId);
  const inUse = messages.some((msg: Message) => msg[field].includes(id));
  if (inUse) {
    throw conflict(
      `No se puede borrar el ${entityLabel} porque está en uso por uno o más mensajes`,
    );
  }
}
