import { itemHash } from "../lib/keys.js";
import type { GoalItem } from "../types/event.js";
import type { Funnel } from "../types/funnel.js";
import type { FunnelJourney, GoalDayItem } from "../types/stats.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface FunnelProgressEvent {
  name: string;
  ts: string;
  item?: GoalItem;
}

export interface FunnelAdvance {
  journey: FunnelJourney;
  /** Índices de paso que pasan a contarse. Vacío si el recorrido no avanza. */
  stepIndexes: number[];
  /** true si este evento deja el recorrido en el último paso. */
  completed: boolean;
  changed: boolean;
}

function utcDay(ts: string, fallback = new Date()): string {
  const parsed = new Date(ts);
  const date = Number.isNaN(parsed.getTime()) ? fallback : parsed;
  return date.toISOString().slice(0, 10);
}

function eventTime(ts: string, fallback = new Date()): number {
  const parsed = Date.parse(ts);
  return Number.isNaN(parsed) ? fallback.getTime() : parsed;
}

function resolveOriginItem(item: GoalItem | undefined): GoalDayItem | undefined {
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

function withOrigin(
  journey: FunnelJourney,
  item: GoalDayItem | undefined,
): FunnelJourney {
  if (journey.originItem || !item) return journey;
  return { ...journey, originItem: item };
}

function withinWindow(
  journey: FunnelJourney,
  eventTs: string,
  windowDays: number,
  now: Date,
): boolean {
  const start = eventTime(journey.startedAt, now);
  const current = eventTime(eventTs, now);
  return current >= start && current - start <= windowDays * DAY_MS;
}

function stepIndexesBetween(fromExclusive: number, toInclusive: number): number[] {
  const indexes: number[] = [];
  for (let index = fromExclusive + 1; index <= toInclusive; index++) {
    indexes.push(index);
  }
  return indexes;
}

function startJourney(
  funnel: Pick<Funnel, "id" | "goalId" | "version" | "steps">,
  event: FunnelProgressEvent,
  revision: number,
  now: Date,
): FunnelAdvance {
  const origin = resolveOriginItem(event.item);
  const journey: FunnelJourney = {
    goalId: funnel.goalId,
    funnelId: funnel.id,
    version: funnel.version,
    startedAt: event.ts,
    startedDay: utcDay(event.ts, now),
    reachedStep: 0,
    revision,
    ...(origin ? { originItem: origin } : {}),
  };
  return {
    journey,
    stepIndexes: [0],
    completed: funnel.steps.length === 1,
    changed: true,
  };
}

/**
 * Avanza el recorrido de un visitante con un evento.
 * Solo el primer paso abre el recorrido. Un paso posterior da por
 * superados los anteriores. El plazo se mide desde el inicio.
 */
export function advanceFunnel(
  funnel: Pick<Funnel, "id" | "goalId" | "version" | "steps" | "windowDays">,
  journey: FunnelJourney | null,
  event: FunnelProgressEvent,
  now = new Date(),
): FunnelAdvance | null {
  const stepIndex = funnel.steps.indexOf(event.name);
  if (stepIndex < 0) return null;

  const lastStep = funnel.steps.length - 1;
  const origin = resolveOriginItem(event.item);

  if (!journey) {
    if (stepIndex !== 0) return null;
    return startJourney(funnel, event, 1, now);
  }

  if (!withinWindow(journey, event.ts, funnel.windowDays, now)) {
    if (stepIndex !== 0) return null;
    return startJourney(funnel, event, journey.revision + 1, now);
  }

  const withItem = withOrigin(journey, origin);
  const originChanged = withItem !== journey;

  if (stepIndex <= journey.reachedStep) {
    if (!originChanged) {
      return {
        journey,
        stepIndexes: [],
        completed: false,
        changed: false,
      };
    }
    return {
      journey: { ...withItem, revision: journey.revision + 1 },
      stepIndexes: [],
      completed: false,
      changed: true,
    };
  }

  const reachedStep = stepIndex;
  const next: FunnelJourney = {
    ...withItem,
    reachedStep,
    revision: journey.revision + 1,
  };
  return {
    journey: next,
    stepIndexes: stepIndexesBetween(journey.reachedStep, reachedStep),
    completed: reachedStep === lastStep,
    changed: true,
  };
}
