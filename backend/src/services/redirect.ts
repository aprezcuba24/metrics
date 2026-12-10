import { isPreviewBot } from "../lib/bots.js";
import { eventExpiresAt, truncateUserAgent } from "../lib/events.js";
import { notFound } from "../lib/http.js";
import { newEntityId } from "../lib/ids.js";
import { dailyVisitorHash } from "../lib/visitor.js";
import { putLinkEvent } from "../repositories/events.js";
import { getLinkByCode } from "../repositories/links.js";
import { getTenant } from "../repositories/tenants.js";
import type { LinkEvent } from "../types/event.js";
import type { Link } from "../types/link.js";

export interface RedirectMeta {
  ip: string;
  userAgent: string;
  country?: string;
}

function buildLinkEvent(
  link: Link,
  meta: RedirectMeta,
  salt: string,
  now: Date,
): LinkEvent {
  const userAgent = truncateUserAgent(meta.userAgent);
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
    ...(meta.country ? { country: meta.country } : {}),
    expiresAt: eventExpiresAt(now),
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
