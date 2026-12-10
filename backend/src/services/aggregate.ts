import { eventExpiresAt } from "../lib/events.js";
import { applyStatsIncrement } from "../repositories/stats.js";
import type { AggregatableEvent, StatsIncrement } from "../types/stats.js";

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
  };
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
