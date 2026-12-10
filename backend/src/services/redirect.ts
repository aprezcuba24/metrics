import { isPreviewBot } from "../lib/bots.js";
import { notFound } from "../lib/http.js";
import { newEntityId } from "../lib/ids.js";
import { dailyVisitorHash } from "../lib/visitor.js";
import { putLinkEvent } from "../repositories/events.js";
import { getLinkByCode } from "../repositories/links.js";
import { getTenant } from "../repositories/tenants.js";
import type { LinkEvent } from "../types/event.js";
import type { Link } from "../types/link.js";

const EVENT_TTL_SECONDS = 90 * 24 * 60 * 60;
const MAX_USER_AGENT_LENGTH = 512;

export interface RedirectMeta {
  ip: string;
  userAgent: string;
}

function buildLinkEvent(
  link: Link,
  meta: RedirectMeta,
  salt: string,
  now: Date,
): LinkEvent {
  const userAgent = meta.userAgent.slice(0, MAX_USER_AGENT_LENGTH);
  return {
    id: newEntityId(),
    type: isPreviewBot(userAgent) ? "preview" : "click",
    tenantId: link.tenantId,
    code: link.code,
    messageId: link.messageId,
    channelId: link.channelId,
    goalId: link.goalId,
    goalType: link.goalType,
    active: link.active,
    ts: now.toISOString(),
    visitorHash: dailyVisitorHash(meta.ip, userAgent, salt, now),
    userAgent,
    expiresAt: Math.floor(now.getTime() / 1000) + EVENT_TTL_SECONDS,
  };
}

export async function resolveRedirect(
  code: string,
  meta: RedirectMeta,
): Promise<string> {
  const link = await getLinkByCode(code);
  if (!link || link.goalType === "app") {
    throw notFound("Enlace no encontrado");
  }

  try {
    const tenant = await getTenant(link.tenantId);
    const event = buildLinkEvent(link, meta, tenant?.salt ?? "", new Date());
    await putLinkEvent(event);
  } catch (err) {
    console.error("Error registrando evento de redirección", err);
  }

  return link.targetUrl;
}
