import { z } from "zod";
import type { ChannelNetwork } from "./channel.js";
import type { GoalItem } from "./event.js";
import type { GoalType } from "./goal.js";
import type { DeviceType, OsType } from "../lib/userAgent.js";

export type AggregatableEventType = "click" | "preview" | "visit" | "conversion";
export type StatsDimensionName = "device" | "os" | "country" | "page";

export interface StatsDimensions {
  device: DeviceType;
  os: OsType;
  country: string;
  page?: string;
}

export interface AggregatableEntry {
  PK: string;
  SK: string;
  type: "entry";
  tenantId: string;
  visitorId: string;
  path: string;
  viaMessage?: boolean;
  siteKey?: string;
  source?: string;
  ts: string;
}

export interface AggregatableGoalEvent {
  PK: string;
  SK: string;
  type: "event" | "conversion";
  tenantId: string;
  visitorId: string;
  siteKey?: string;
  name?: string;
  value?: number;
  item?: GoalItem;
  method?: string;
  orderId?: string;
  ts: string;
  expiresAt?: number;
}

export interface GoalDayItem {
  hash: string;
  id?: string;
  type?: string;
  name?: string;
}

export interface GoalDayIncrement {
  eventPk: string;
  eventSk: string;
  tenantId: string;
  day: string;
  siteKey: string;
  type: "event" | "conversion";
  name: string;
  count: number;
  value: number;
  item?: GoalDayItem;
}

/** Recorrido de un visitante en una versión de embudo. */
export interface FunnelJourney {
  goalId: string;
  funnelId: string;
  version: number;
  startedAt: string;
  startedDay: string;
  reachedStep: number;
  revision: number;
  originItem?: GoalDayItem;
}

/** Escritura de avance que entra en la misma transacción que el evento. */
export interface FunnelProgressWrite {
  goalId: string;
  funnelId: string;
  version: number;
  day: string;
  /** null si el recorrido todavía no existe. */
  expectedRevision: number | null;
  journey: FunnelJourney;
  /** Índices de paso que suman 1 en el día de inicio. */
  stepIndexes: number[];
  completedItem?: GoalDayItem;
  visitorId: string;
  expiresAt: number;
}

export interface AggregatableEvent {
  PK: string;
  SK: string;
  type: AggregatableEventType;
  tenantId: string;
  code: string;
  messageId: string;
  channelId: string;
  goalId: string;
  goalType: GoalType;
  ts: string;
  visitorHash?: string;
  visitorId?: string;
  path?: string;
  value?: number;
  userAgent?: string;
  country?: string;
  expiresAt?: number;
}

export interface StatsIncrement {
  eventPk: string;
  eventSk: string;
  tenantId: string;
  code: string;
  messageId: string;
  channelId: string;
  goalId: string;
  goalType: GoalType;
  ts: string;
  hour: string;
  visitorKey?: string;
  visitorExpiresAt?: number;
  clicks: number;
  previews: number;
  visits: number;
  conversions: number;
  conversionValue: number;
  setsFirstEventAt: boolean;
  dimensions?: StatsDimensions;
}

export interface CounterTotals {
  clicks: number;
  previews: number;
  visits: number;
  uniqueVisitors: number;
  conversions: number;
  conversionValue: number;
}

export interface LinkTotalRecord extends CounterTotals {
  code: string;
  firstEventAt?: string;
}

export interface HourlyBucket extends CounterTotals {
  hour: string;
}

export interface DimensionRecord {
  dimension: StatsDimensionName;
  value: string;
  count: number;
}

export interface BreakdownItem {
  value: string;
  count: number;
}

export interface StatsBreakdown {
  device: BreakdownItem[];
  os: BreakdownItem[];
  country: BreakdownItem[];
  page: BreakdownItem[];
}

export interface ChannelPagesBreakdown {
  channelId: string;
  channelName: string;
  channelNetwork: ChannelNetwork;
  total: number;
  items: BreakdownItem[];
}

export interface PageParam {
  key: string;
  value: string;
}

export interface PageEntryRow {
  path: string;
  pathname: string;
  params: PageParam[];
  entries: number;
  viaMessage: number;
  direct: number;
  google: number;
  ai: number;
  referral: number;
}

export interface PagesSiteRow {
  siteKey: string;
  name: string;
  entries: number;
  pages: PageEntryRow[];
}

export interface PagesStatsResponse {
  days: number;
  totalEntries: number;
  sites: PagesSiteRow[];
}

export interface GoalSessions {
  total: number;
  viaMessage: number;
  direct: number;
  google: number;
  ai: number;
  referral: number;
}

export interface GoalMessageRow extends CounterTotals {
  messageId: string;
  title: string;
}

export interface GoalChannelRow extends CounterTotals {
  channelId: string;
  name: string;
}

export interface GoalEventItemRow {
  id?: string;
  type?: string;
  name?: string;
  count: number;
  value: number;
}

export interface GoalEventRow {
  type: "event" | "conversion";
  name: string;
  count: number;
  value: number;
  items: GoalEventItemRow[];
}

export interface GoalFunnelStepStats {
  name: string;
  count: number;
}

export interface GoalFunnelItemStats {
  id?: string;
  type?: string;
  name?: string;
  count: number;
}

export interface GoalFunnelStats {
  id: string;
  version: number;
  steps: GoalFunnelStepStats[];
  completed: number;
  completedWithoutItem: number;
  items: GoalFunnelItemStats[];
}

export interface GoalStatsResponse {
  goal: {
    id: string;
    name: string;
    type: GoalType;
    url: string;
  };
  days: number;
  from: string;
  to: string;
  totals: CounterTotals & { joinIntent: number };
  sessions: GoalSessions | null;
  messages: GoalMessageRow[];
  channels: GoalChannelRow[];
  events: GoalEventRow[];
  funnels: GoalFunnelStats[] | null;
}

export const PAGES_STATS_DAYS = [7, 30, 90] as const;
export const PAGES_STATS_LIMIT = 50;
export const GOAL_STATS_LIMIT = 50;

export const pagesQuerySchema = z.object({
  days: z.coerce
    .number()
    .int()
    .refine(
      (d) => (PAGES_STATS_DAYS as readonly number[]).includes(d),
      "Periodo inválido (7, 30 o 90 días)",
    )
    .default(30),
});

export type PageDaySource =
  | "message"
  | "direct"
  | "google"
  | "ai"
  | "referral";

export interface PageDayIncrement {
  eventPk: string;
  eventSk: string;
  tenantId: string;
  day: string;
  siteKey: string;
  path: string;
  source: PageDaySource;
}

export interface KpiSummary extends CounterTotals {
  joinIntent: number;
  exposedAudience: number;
  ctr: number | null;
  conversionRate: number | null;
}

export interface LinkStatsRow extends CounterTotals {
  code: string;
  channelId: string;
  channelName: string;
  channelNetwork: ChannelNetwork;
  goalId: string;
  goalName: string;
  goalType: GoalType;
  active: boolean;
  ctr: number | null;
  conversionRate: number | null;
  firstEventAt: string | null;
}

export interface MessageStatsResponse {
  message: {
    id: string;
    title: string;
    publishedAt: string | null;
  };
  tz: string;
  kpis: KpiSummary;
  timeToFirstEventSeconds: number | null;
  firstEventAt: string | null;
  hourly: HourlyBucket[];
  links: LinkStatsRow[];
  breakdown: StatsBreakdown;
  pagesByChannel: ChannelPagesBreakdown[];
}

export interface MessageOverviewRow extends KpiSummary {
  messageId: string;
  title: string;
  publishedAt: string | null;
  firstEventAt: string | null;
}

export interface ChannelComparisonRow extends KpiSummary {
  channelId: string;
  name: string;
  network: ChannelNetwork;
  audienceSize: number;
  messagesCount: number;
}

export interface GoalComparisonRow extends KpiSummary {
  goalId: string;
  name: string;
  type: GoalType;
  messagesCount: number;
}

export interface TimeComparisonRow {
  key: number;
  label: string;
  messagesCount: number;
  clicks: number;
  visits: number;
  uniqueVisitors: number;
  conversions: number;
  ctr: number | null;
}

export interface OverviewStatsResponse {
  tz: string;
  totals: KpiSummary;
  messages: MessageOverviewRow[];
  byChannel: ChannelComparisonRow[];
  byGoal: GoalComparisonRow[];
  byWeekday: TimeComparisonRow[];
  byPublishHour: TimeComparisonRow[];
}

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const tzQuerySchema = z.object({
  tz: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .refine(isValidTimeZone, "Zona horaria inválida")
    .default("UTC"),
});
