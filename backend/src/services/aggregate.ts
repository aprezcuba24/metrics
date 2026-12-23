import { parseCountryHeader } from "../lib/country.js";
import { eventExpiresAt } from "../lib/events.js";
import { itemHash } from "../lib/keys.js";
import { UNKNOWN_SITE_KEY } from "../lib/site.js";
import { parseUserAgent } from "../lib/userAgent.js";
import {
  applyGoalEvent,
  applyPageEntry,
  applyStatsIncrement,
  getFunnelJourney,
} from "../repositories/stats.js";
import type { GoalItem } from "../types/event.js";
import type { Funnel } from "../types/funnel.js";
import type {
  AggregatableEntry,
  AggregatableEvent,
  AggregatableGoalEvent,
  FunnelProgressWrite,
  GoalDayIncrement,
  GoalDayItem,
  PageDayIncrement,
  PageDaySource,
  StatsDimensions,
  StatsIncrement,
} from "../types/stats.js";
import { advanceFunnel } from "./funnelProgress.js";
import { listActiveFunnelsForSite } from "./funnels.js";

/** Cabe en una transacción de 100 escrituras junto al evento y sus contadores. */
export const MAX_FUNNELS_PER_EVENT = 32;
const JOURNEY_CONFLICT_ATTEMPTS = 5;

const PAGE_DAY_SOURCES = new Set<PageDaySource>([
  "message",
  "direct",
  "google",
  "ai",
  "referral",
]);

function resolvePageDaySource(entry: AggregatableEntry): PageDaySource {
  if (
    typeof entry.source === "string" &&
    PAGE_DAY_SOURCES.has(entry.source as PageDaySource)
  ) {
    return entry.source as PageDaySource;
  }
  return entry.viaMessage === true ? "message" : "direct";
}

function extractDimensions(event: AggregatableEvent): StatsDimensions {
  const { device, os } = parseUserAgent(event.userAgent);
  return {
    device,
    os,
    country: parseCountryHeader(event.country),
  };
}

export function hourBucket(ts: string, fallback = new Date()): string {
  const parsed = new Date(ts);
  const date = Number.isNaN(parsed.getTime()) ? fallback : parsed;
  return date.toISOString().slice(0, 13);
}

export function buildStatsIncrement(
  event: AggregatableEvent,
  now = new Date(),
): StatsIncrement {
  const base = {
    eventPk: event.PK,
    eventSk: event.SK,
    tenantId: event.tenantId,
    code: event.code,
    messageId: event.messageId,
    channelId: event.channelId,
    goalId: event.goalId,
    goalType: event.goalType,
    ts: event.ts,
    hour: hourBucket(event.ts, now),
    clicks: 0,
    previews: 0,
    visits: 0,
    conversions: 0,
    conversionValue: 0,
    setsFirstEventAt: false,
  };

  if (event.type === "click") {
    return {
      ...base,
      clicks: 1,
      setsFirstEventAt: true,
      dimensions: extractDimensions(event),
      ...(event.visitorHash
        ? {
            visitorKey: event.visitorHash,
            visitorExpiresAt: event.expiresAt ?? eventExpiresAt(now),
          }
        : {}),
    };
  }

  if (event.type === "preview") {
    return { ...base, previews: 1 };
  }

  if (event.type === "visit") {
    return {
      ...base,
      visits: 1,
      setsFirstEventAt: true,
      dimensions: {
        ...extractDimensions(event),
        page: event.path && event.path.length > 0 ? event.path : "unknown",
      },
      ...(event.visitorId
        ? {
            visitorKey: event.visitorId,
            visitorExpiresAt: event.expiresAt ?? eventExpiresAt(now),
          }
        : {}),
    };
  }

  return {
    ...base,
    conversions: 1,
    conversionValue: typeof event.value === "number" ? event.value : 0,
    dimensions: extractDimensions(event),
  };
}

export function utcDay(ts: string, fallback = new Date()): string {
  const parsed = new Date(ts);
  const date = Number.isNaN(parsed.getTime()) ? fallback : parsed;
  return date.toISOString().slice(0, 10);
}

export function buildPageDayIncrement(
  entry: AggregatableEntry,
  now = new Date(),
): PageDayIncrement {
  return {
    eventPk: entry.PK,
    eventSk: entry.SK,
    tenantId: entry.tenantId,
    day: utcDay(entry.ts, now),
    siteKey:
      typeof entry.siteKey === "string" && entry.siteKey.length > 0
        ? entry.siteKey
        : UNKNOWN_SITE_KEY,
    path: entry.path,
    source: resolvePageDaySource(entry),
  };
}

function resolveGoalItem(item: GoalItem | undefined): GoalDayItem | undefined {
  if (!item) return undefined;
  const identity = item.id || item.name;
  if (!identity) return undefined;
  return {
    hash: itemHash(item.type ?? "", identity),
    ...(item.id ? { id: item.id } : {}),
    ...(item.type ? { type: item.type } : {}),
    ...(item.name ? { name: item.name } : {}),
  };
}

export function buildGoalDayIncrement(
  event: AggregatableGoalEvent,
  now = new Date(),
): GoalDayIncrement {
  const item = resolveGoalItem(event.item);
  return {
    eventPk: event.PK,
    eventSk: event.SK,
    tenantId: event.tenantId,
    day: utcDay(event.ts, now),
    siteKey:
      typeof event.siteKey === "string" && event.siteKey.length > 0
        ? event.siteKey
        : UNKNOWN_SITE_KEY,
    type: event.type,
    name: typeof event.name === "string" ? event.name : "",
    count: 1,
    value:
      typeof event.value === "number" && Number.isFinite(event.value)
        ? event.value
        : 0,
    ...(item ? { item } : {}),
  };
}

export async function aggregateEntry(
  entry: AggregatableEntry,
  now = new Date(),
): Promise<"applied" | "skipped"> {
  const result = await applyPageEntry(
    buildPageDayIncrement(entry, now),
    now.toISOString(),
  );
  return result === "already_aggregated" ? "skipped" : "applied";
}

export async function aggregateEvent(
  event: AggregatableEvent,
  now = new Date(),
): Promise<"applied" | "skipped"> {
  const increment = buildStatsIncrement(event, now);
  const nowIso = now.toISOString();
  const includeVisitor = Boolean(increment.visitorKey);

  const first = await applyStatsIncrement(increment, {
    includeVisitor,
    nowIso,
  });
  if (first === "already_aggregated") {
    return "skipped";
  }
  if (first === "applied") {
    return "applied";
  }

  const retry = await applyStatsIncrement(increment, {
    includeVisitor: false,
    nowIso,
  });
  return retry === "already_aggregated" ? "skipped" : "applied";
}

async function matchingFunnels(
  event: AggregatableGoalEvent,
  siteKey: string,
): Promise<Funnel[]> {
  const name = typeof event.name === "string" ? event.name : "";
  if (!name || siteKey === UNKNOWN_SITE_KEY) {
    return [];
  }
  const funnels = await listActiveFunnelsForSite(event.tenantId, siteKey);
  return funnels
    .filter((funnel) => funnel.steps.includes(name))
    .sort(
      (left, right) =>
        left.goalId.localeCompare(right.goalId) ||
        left.id.localeCompare(right.id),
    );
}

async function buildFunnelWrites(
  event: AggregatableGoalEvent,
  funnels: Funnel[],
  expiresAt: number,
  now: Date,
): Promise<FunnelProgressWrite[]> {
  const name = event.name ?? "";
  const writes: FunnelProgressWrite[] = [];

  for (const funnel of funnels) {
    const current = await getFunnelJourney(
      event.PK,
      funnel.goalId,
      funnel.id,
      funnel.version,
    );
    const advanced = advanceFunnel(
      funnel,
      current,
      { name, ts: event.ts, item: event.item },
      now,
    );
    if (!advanced?.changed) continue;
    writes.push({
      goalId: funnel.goalId,
      funnelId: funnel.id,
      version: funnel.version,
      day: advanced.journey.startedDay,
      expectedRevision: current ? current.revision : null,
      journey: advanced.journey,
      stepIndexes: advanced.stepIndexes,
      ...(advanced.completed && advanced.journey.originItem
        ? { completedItem: advanced.journey.originItem }
        : {}),
      visitorId: event.visitorId,
      expiresAt,
    });
  }

  if (writes.length > MAX_FUNNELS_PER_EVENT) {
    console.warn(
      `El evento ${event.SK} afecta a ${writes.length} embudos; se omiten ${writes.length - MAX_FUNNELS_PER_EVENT}`,
    );
    return writes.slice(0, MAX_FUNNELS_PER_EVENT);
  }
  return writes;
}

export async function aggregateGoalEvent(
  event: AggregatableGoalEvent,
  now = new Date(),
): Promise<"applied" | "skipped"> {
  const increment = buildGoalDayIncrement(event, now);
  const nowIso = now.toISOString();
  const funnels = await matchingFunnels(event, increment.siteKey);

  if (funnels.length === 0) {
    const result = await applyGoalEvent(increment, nowIso);
    return result === "already_aggregated" ? "skipped" : "applied";
  }

  const expiresAt = event.expiresAt ?? eventExpiresAt(now);
  for (let attempt = 0; attempt < JOURNEY_CONFLICT_ATTEMPTS; attempt++) {
    const writes = await buildFunnelWrites(event, funnels, expiresAt, now);
    const result = await applyGoalEvent(increment, nowIso, writes);
    if (result === "journey_conflict") {
      continue;
    }
    return result === "already_aggregated" ? "skipped" : "applied";
  }
  throw new Error("No se pudo actualizar el recorrido del embudo");
}
