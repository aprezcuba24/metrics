import {
  eventExpiresAt,
  normalizeLandingPath,
  truncateUserAgent,
} from "../lib/events.js";
import { HttpError, notFound } from "../lib/http.js";
import { newEntityId } from "../lib/ids.js";
import { classifyEntrySource } from "../lib/referrer.js";
import {
  UNKNOWN_SITE_KEY,
  goalSiteKey,
  resolveSiteKey,
  siteOriginFromKey,
} from "../lib/site.js";
import {
  getAttribution,
  putEntry,
  putGoalEvent,
  putVisitWithAttribution,
} from "../repositories/events.js";
import { listGoals } from "../repositories/goals.js";
import { getLinkByCode } from "../repositories/links.js";
import { getTenant, getTenantIdByPublicKey } from "../repositories/tenants.js";
import type {
  Attribution,
  ConversionEvent,
  EntryEvent,
  GoalEvent,
  GoalItem,
  IngestEventInput,
  VisitEvent,
} from "../types/event.js";
import type { Goal } from "../types/goal.js";
import type { Tenant } from "../types/tenant.js";

export interface IngestMeta {
  publicKey?: string;
  origin?: string;
  userAgent: string;
  country?: string;
}

export interface IngestResult {
  accepted: boolean;
  attributed: boolean;
}

function normalizeOrigin(origin: string): string | null {
  try {
    return new URL(origin.trim()).origin;
  } catch {
    return null;
  }
}

async function resolveTenantForIngest(
  publicKey: string | undefined,
  origin: string | undefined,
): Promise<Tenant> {
  const key = publicKey?.trim();
  if (!key) {
    throw new HttpError(401, "Clave pública requerida");
  }

  const tenantId = await getTenantIdByPublicKey(key);
  if (!tenantId) {
    throw new HttpError(401, "Clave pública inválida");
  }

  const tenant = await getTenant(tenantId);
  if (!tenant) {
    throw new HttpError(401, "Clave pública inválida");
  }

  if (origin && origin.trim().length > 0) {
    const normalized = normalizeOrigin(origin);
    if (!normalized || !tenant.allowedOrigins.includes(normalized)) {
      throw new HttpError(403, "Origen no permitido");
    }
  }

  return tenant;
}

function requestOriginOf(origin: string | undefined): string | null {
  return origin && origin.trim().length > 0 ? normalizeOrigin(origin) : null;
}

async function resolveIngestSite(input: {
  tenantId: string;
  origin?: string;
  bodySite?: string;
}): Promise<{
  goals: Goal[];
  requestOrigin: string | null;
  siteKey: string;
}> {
  const goals = await listGoals(input.tenantId);
  const requestOrigin = requestOriginOf(input.origin);
  const siteKey = resolveSiteKey({
    requestOrigin,
    bodySite: input.bodySite,
    appGoals: goals,
  });
  return { goals, requestOrigin, siteKey };
}

function compactItem(item: GoalItem | undefined): GoalItem | undefined {
  if (!item) return undefined;
  const compact: GoalItem = {
    ...(item.id ? { id: item.id } : {}),
    ...(item.type ? { type: item.type } : {}),
    ...(item.name ? { name: item.name } : {}),
  };
  return Object.keys(compact).length > 0 ? compact : undefined;
}

function goalFields(input: IngestEventInput): Pick<
  GoalEvent,
  "name" | "value" | "item" | "method" | "orderId"
> {
  const item = compactItem(input.item);
  return {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.value !== undefined ? { value: input.value } : {}),
    ...(item ? { item } : {}),
    ...(input.method !== undefined ? { method: input.method } : {}),
    ...(input.orderId !== undefined ? { orderId: input.orderId } : {}),
  };
}

export async function ingestEvent(
  meta: IngestMeta,
  input: IngestEventInput,
): Promise<IngestResult> {
  const tenant = await resolveTenantForIngest(meta.publicKey, meta.origin);
  const now = new Date();
  const ts = input.ts ?? now.toISOString();
  const userAgent = truncateUserAgent(meta.userAgent);
  const expiresAt = eventExpiresAt(now);

  if (input.type === "entry") {
    const path = normalizeLandingPath(input.path);
    if (!path) {
      return { accepted: true, attributed: false };
    }

    const { goals, siteKey } = await resolveIngestSite({
      tenantId: tenant.tenantId,
      origin: meta.origin,
      bodySite: input.site,
    });
    const viaMessage = input.viaMessage === true;
    const source = classifyEntrySource({
      viaMessage,
      referrer: input.referrer,
      path,
      siteOrigin: siteOriginFromKey(siteKey, goals),
    });

    const entry: EntryEvent = {
      id: newEntityId(),
      type: "entry",
      tenantId: tenant.tenantId,
      visitorId: input.visitorId,
      path,
      viaMessage,
      siteKey,
      source,
      ts,
      userAgent,
      ...(meta.country ? { country: meta.country } : {}),
      expiresAt,
    };
    await putEntry(entry);
    return { accepted: true, attributed: false };
  }

  if (input.type === "visit") {
    const link = await getLinkByCode(input.code!);
    if (!link || link.tenantId !== tenant.tenantId || link.goalType !== "app") {
      throw notFound("Enlace no encontrado");
    }

    const visitPath = normalizeLandingPath(input.path);
    const event: VisitEvent = {
      id: newEntityId(),
      type: "visit",
      tenantId: tenant.tenantId,
      code: link.code,
      messageId: link.messageId,
      channelId: link.channelId,
      goalId: link.goalId,
      goalType: "app",
      active: link.active,
      visitorId: input.visitorId,
      ...(visitPath ? { path: visitPath } : {}),
      ts,
      userAgent,
      ...(meta.country ? { country: meta.country } : {}),
      expiresAt,
    };

    const attribution: Attribution = {
      tenantId: tenant.tenantId,
      visitorId: input.visitorId,
      code: link.code,
      messageId: link.messageId,
      channelId: link.channelId,
      goalId: link.goalId,
      updatedAt: now.toISOString(),
    };

    await putVisitWithAttribution(event, attribution);
    return { accepted: true, attributed: true };
  }

  const { requestOrigin, siteKey: resolvedSite } = await resolveIngestSite({
    tenantId: tenant.tenantId,
    origin: meta.origin,
    bodySite: input.site,
  });
  const attribution = await getAttribution(tenant.tenantId, input.visitorId);

  let siteKey = resolvedSite;
  if (
    input.type === "conversion" &&
    siteKey === UNKNOWN_SITE_KEY &&
    !requestOrigin &&
    attribution
  ) {
    siteKey = goalSiteKey(attribution.goalId);
  }

  const goalEvent: GoalEvent = {
    id: newEntityId(),
    type: input.type,
    tenantId: tenant.tenantId,
    visitorId: input.visitorId,
    siteKey,
    ...goalFields(input),
    ts,
    userAgent,
    ...(meta.country ? { country: meta.country } : {}),
    expiresAt,
  };

  if (input.type === "event") {
    await putGoalEvent(goalEvent);
    return { accepted: true, attributed: false };
  }

  if (!attribution) {
    await putGoalEvent(goalEvent);
    return { accepted: true, attributed: false };
  }

  const conversion: ConversionEvent = {
    id: goalEvent.id,
    type: "conversion",
    tenantId: tenant.tenantId,
    code: attribution.code,
    messageId: attribution.messageId,
    channelId: attribution.channelId,
    goalId: attribution.goalId,
    goalType: "app",
    visitorId: input.visitorId,
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.value !== undefined ? { value: input.value } : {}),
    ts,
    userAgent,
    ...(meta.country ? { country: meta.country } : {}),
    expiresAt,
  };

  const stored = await putGoalEvent(goalEvent, conversion);
  return {
    accepted: true,
    attributed: stored === "stored",
  };
}
