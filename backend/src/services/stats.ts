import { notFound } from "../lib/http.js";
import { listChannels } from "../repositories/channels.js";
import { listGoals } from "../repositories/goals.js";
import { listLinksByMessage, listTenantLinks } from "../repositories/links.js";
import { getMessage, listMessages } from "../repositories/messages.js";
import {
  batchGetTotals,
  queryDimensions,
  queryHourly,
} from "../repositories/stats.js";
import type { Channel } from "../types/channel.js";
import type { Goal } from "../types/goal.js";
import type { Link } from "../types/link.js";
import type { Message } from "../types/message.js";
import type {
  BreakdownItem,
  ChannelComparisonRow,
  CounterTotals,
  DimensionRecord,
  GoalComparisonRow,
  HourlyBucket,
  KpiSummary,
  LinkStatsRow,
  LinkTotalRecord,
  MessageOverviewRow,
  MessageStatsResponse,
  OverviewStatsResponse,
  StatsBreakdown,
  TimeComparisonRow,
} from "../types/stats.js";

const WEEKDAY_LABELS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function emptyTotals(): CounterTotals {
  return {
    clicks: 0,
    previews: 0,
    visits: 0,
    uniqueVisitors: 0,
    conversions: 0,
    conversionValue: 0,
  };
}

export function sumTotals(items: CounterTotals[]): CounterTotals {
  return items.reduce<CounterTotals>(
    (acc, item) => ({
      clicks: acc.clicks + item.clicks,
      previews: acc.previews + item.previews,
      visits: acc.visits + item.visits,
      uniqueVisitors: acc.uniqueVisitors + item.uniqueVisitors,
      conversions: acc.conversions + item.conversions,
      conversionValue: acc.conversionValue + item.conversionValue,
    }),
    emptyTotals(),
  );
}

export function ctr(
  uniqueVisitors: number,
  exposedAudience: number,
): number | null {
  if (exposedAudience <= 0) {
    return null;
  }
  return uniqueVisitors / exposedAudience;
}

export function conversionRate(
  conversions: number,
  appUniqueVisitors: number,
): number | null {
  if (appUniqueVisitors <= 0) {
    return null;
  }
  return conversions / appUniqueVisitors;
}

export function timeToFirstEvent(
  publishedAt: string | null,
  firstEventAt: string | null,
): number | null {
  if (!publishedAt || !firstEventAt) {
    return null;
  }
  const diffMs = Date.parse(firstEventAt) - Date.parse(publishedAt);
  if (Number.isNaN(diffMs) || diffMs < 0) {
    return null;
  }
  return Math.floor(diffMs / 1000);
}

function minIso(values: Array<string | undefined>): string | null {
  let min: string | null = null;
  for (const val of values) {
    if (val && (!min || val < min)) {
      min = val;
    }
  }
  return min;
}

function addHoursIso(hourIso: string, offsetHours: number): string {
  const base = Date.parse(`${hourIso}:00:00.000Z`);
  return new Date(base + offsetHours * 3_600_000).toISOString().slice(0, 13);
}

export function fillHourlyCurve(
  startIso: string | null,
  buckets: HourlyBucket[],
  hours = 48,
): HourlyBucket[] {
  if (!startIso) {
    return [];
  }
  const startHour = new Date(startIso).toISOString().slice(0, 13);
  const byHour = new Map<string, CounterTotals>();

  for (const bucket of buckets) {
    const prev = byHour.get(bucket.hour);
    byHour.set(bucket.hour, prev ? sumTotals([prev, bucket]) : bucket);
  }

  return Array.from({ length: hours }, (_, i) => {
    const hour = addHoursIso(startHour, i);
    const counters = byHour.get(hour) ?? emptyTotals();
    return { hour, ...counters };
  });
}

function sortBreakdown(map: Map<string, number>): BreakdownItem[] {
  return Array.from(map.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

export function mergeDimensions(records: DimensionRecord[]): StatsBreakdown {
  const device = new Map<string, number>();
  const os = new Map<string, number>();
  const country = new Map<string, number>();

  for (const rec of records) {
    const target =
      rec.dimension === "device"
        ? device
        : rec.dimension === "os"
          ? os
          : country;
    target.set(rec.value, (target.get(rec.value) ?? 0) + rec.count);
  }

  return {
    device: sortBreakdown(device),
    os: sortBreakdown(os),
    country: sortBreakdown(country),
  };
}

function buildKpis(
  links: Link[],
  totalsMap: Map<string, LinkTotalRecord>,
  channelsById: Map<string, Channel>,
): KpiSummary {
  const records = links.map((l) => totalsMap.get(l.code) ?? emptyTotals());
  const totals = sumTotals(records);

  const joinIntent = links
    .filter((l) => l.goalType !== "app")
    .reduce((acc, l) => acc + (totalsMap.get(l.code)?.uniqueVisitors ?? 0), 0);

  const appUnique = links
    .filter((l) => l.goalType === "app")
    .reduce((acc, l) => acc + (totalsMap.get(l.code)?.uniqueVisitors ?? 0), 0);

  const seenMsgChannel = new Set<string>();
  let exposedAudience = 0;
  for (const link of links) {
    const pair = `${link.messageId}#${link.channelId}`;
    if (!seenMsgChannel.has(pair)) {
      seenMsgChannel.add(pair);
      exposedAudience += channelsById.get(link.channelId)?.audienceSize ?? 0;
    }
  }

  return {
    ...totals,
    joinIntent,
    exposedAudience,
    ctr: ctr(totals.uniqueVisitors, exposedAudience),
    conversionRate: conversionRate(totals.conversions, appUnique),
  };
}

function getLocalWeekdayAndHour(
  iso: string,
  tz: string,
): { weekday: number; hour: number } | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const weekdayPart = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hourPart = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const weekday = WEEKDAY_MAP[weekdayPart];
  if (weekday === undefined || Number.isNaN(hourPart)) {
    return null;
  }
  return { weekday, hour: hourPart % 24 };
}

export function groupByChannel(
  channels: Channel[],
  links: Link[],
  totalsMap: Map<string, LinkTotalRecord>,
): ChannelComparisonRow[] {
  const channelsById = new Map(channels.map((c) => [c.id, c]));
  return channels
    .map((channel) => {
      const channelLinks = links.filter((l) => l.channelId === channel.id);
      const messagesCount = new Set(channelLinks.map((l) => l.messageId)).size;
      const kpis = buildKpis(channelLinks, totalsMap, channelsById);
      return {
        channelId: channel.id,
        name: channel.name,
        network: channel.network,
        audienceSize: channel.audienceSize,
        messagesCount,
        ...kpis,
      };
    })
    .sort((a, b) => b.uniqueVisitors - a.uniqueVisitors);
}

export function groupByGoal(
  goals: Goal[],
  links: Link[],
  totalsMap: Map<string, LinkTotalRecord>,
  channelsById: Map<string, Channel>,
): GoalComparisonRow[] {
  return goals
    .map((goal) => {
      const goalLinks = links.filter((l) => l.goalId === goal.id);
      const messagesCount = new Set(goalLinks.map((l) => l.messageId)).size;
      const kpis = buildKpis(goalLinks, totalsMap, channelsById);
      return {
        goalId: goal.id,
        name: goal.name,
        type: goal.type,
        messagesCount,
        ...kpis,
      };
    })
    .sort((a, b) => b.uniqueVisitors - a.uniqueVisitors);
}

function buildTimeComparison(
  keys: number[],
  labels: string[],
  rows: Array<{ key: number; msg: MessageOverviewRow }>,
): TimeComparisonRow[] {
  return keys.map((key, idx) => {
    const group = rows.filter((r) => r.key === key).map((r) => r.msg);
    const clicks = group.reduce((s, m) => s + m.clicks, 0);
    const visits = group.reduce((s, m) => s + m.visits, 0);
    const uniqueVisitors = group.reduce((s, m) => s + m.uniqueVisitors, 0);
    const conversions = group.reduce((s, m) => s + m.conversions, 0);
    const exposed = group.reduce((s, m) => s + m.exposedAudience, 0);
    return {
      key,
      label: labels[idx],
      messagesCount: group.length,
      clicks,
      visits,
      uniqueVisitors,
      conversions,
      ctr: ctr(uniqueVisitors, exposed),
    };
  });
}

export function groupByWeekday(
  messages: MessageOverviewRow[],
  tz: string,
): TimeComparisonRow[] {
  const mapped: Array<{ key: number; msg: MessageOverviewRow }> = [];
  for (const msg of messages) {
    if (!msg.publishedAt) {
      continue;
    }
    const local = getLocalWeekdayAndHour(msg.publishedAt, tz);
    if (local) {
      mapped.push({ key: local.weekday, msg });
    }
  }
  const order = [1, 2, 3, 4, 5, 6, 0];
  return buildTimeComparison(
    order,
    order.map((d) => WEEKDAY_LABELS[d]),
    mapped,
  );
}

export function groupByPublishHour(
  messages: MessageOverviewRow[],
  tz: string,
): TimeComparisonRow[] {
  const mapped: Array<{ key: number; msg: MessageOverviewRow }> = [];
  for (const msg of messages) {
    if (!msg.publishedAt) {
      continue;
    }
    const local = getLocalWeekdayAndHour(msg.publishedAt, tz);
    if (local) {
      mapped.push({ key: local.hour, msg });
    }
  }
  const hours = Array.from({ length: 24 }, (_, h) => h);
  return buildTimeComparison(
    hours,
    hours.map((h) => `${String(h).padStart(2, "0")}:00`),
    mapped,
  );
}

function buildLinkStatsRow(
  link: Link,
  totals: LinkTotalRecord | undefined,
  channelsById: Map<string, Channel>,
  goalsById: Map<string, Goal>,
): LinkStatsRow {
  const channel = channelsById.get(link.channelId);
  const goal = goalsById.get(link.goalId);
  const counters = totals ?? emptyTotals();
  const audience = channel?.audienceSize ?? 0;

  return {
    code: link.code,
    channelId: link.channelId,
    channelName: channel?.name ?? link.channelId,
    channelNetwork: channel?.network ?? "other",
    goalId: link.goalId,
    goalName: goal?.name ?? link.goalId,
    goalType: link.goalType,
    active: link.active,
    ...counters,
    ctr: ctr(counters.uniqueVisitors, audience),
    conversionRate:
      link.goalType === "app"
        ? conversionRate(counters.conversions, counters.uniqueVisitors)
        : null,
    firstEventAt: totals?.firstEventAt ?? null,
  };
}

export async function getMessageStats(
  tenantId: string,
  messageId: string,
  tz: string,
): Promise<MessageStatsResponse> {
  const message = await getMessage(tenantId, messageId);
  if (!message) {
    throw notFound("Mensaje no encontrado");
  }

  const [links, channels, goals] = await Promise.all([
    listLinksByMessage(tenantId, messageId),
    listChannels(tenantId),
    listGoals(tenantId),
  ]);

  const channelsById = new Map(channels.map((c) => [c.id, c]));
  const goalsById = new Map(goals.map((g) => [g.id, g]));
  const codes = links.map((l) => l.code);
  const totalsMap = await batchGetTotals(tenantId, codes);

  const firstEventAt = minIso(
    codes.map((code) => totalsMap.get(code)?.firstEventAt),
  );
  const curveStart = message.publishedAt ?? firstEventAt;

  let hourlyBuckets: HourlyBucket[] = [];
  if (curveStart && codes.length > 0) {
    const fromHour = new Date(curveStart).toISOString().slice(0, 13);
    const toHour = addHoursIso(fromHour, 47);
    const results = await Promise.all(
      codes.map((code) => queryHourly(tenantId, code, fromHour, toHour)),
    );
    hourlyBuckets = results.flat();
  }

  const dimResults = await Promise.all(
    codes.map((code) => queryDimensions(tenantId, code)),
  );

  return {
    message: {
      id: message.id,
      title: message.title,
      publishedAt: message.publishedAt,
    },
    tz,
    kpis: buildKpis(links, totalsMap, channelsById),
    timeToFirstEventSeconds: timeToFirstEvent(message.publishedAt, firstEventAt),
    firstEventAt,
    hourly: fillHourlyCurve(curveStart, hourlyBuckets, 48),
    links: links.map((l) =>
      buildLinkStatsRow(l, totalsMap.get(l.code), channelsById, goalsById),
    ),
    breakdown: mergeDimensions(dimResults.flat()),
  };
}

function buildMessageOverviewRow(
  message: Message,
  links: Link[],
  totalsMap: Map<string, LinkTotalRecord>,
  channelsById: Map<string, Channel>,
): MessageOverviewRow {
  const kpis = buildKpis(links, totalsMap, channelsById);
  const firstEventAt = minIso(
    links.map((l) => totalsMap.get(l.code)?.firstEventAt),
  );
  return {
    messageId: message.id,
    title: message.title,
    publishedAt: message.publishedAt,
    firstEventAt,
    ...kpis,
  };
}

export async function getOverviewStats(
  tenantId: string,
  tz: string,
): Promise<OverviewStatsResponse> {
  const [messages, channels, goals, links] = await Promise.all([
    listMessages(tenantId),
    listChannels(tenantId),
    listGoals(tenantId),
    listTenantLinks(tenantId),
  ]);

  const channelsById = new Map(channels.map((c) => [c.id, c]));
  const totalsMap = await batchGetTotals(
    tenantId,
    links.map((l) => l.code),
  );

  const linksByMessage = new Map<string, Link[]>();
  for (const link of links) {
    const arr = linksByMessage.get(link.messageId) ?? [];
    arr.push(link);
    linksByMessage.set(link.messageId, arr);
  }

  const messageRows = messages.map((msg) =>
    buildMessageOverviewRow(
      msg,
      linksByMessage.get(msg.id) ?? [],
      totalsMap,
      channelsById,
    ),
  );

  return {
    tz,
    totals: buildKpis(links, totalsMap, channelsById),
    messages: messageRows,
    byChannel: groupByChannel(channels, links, totalsMap),
    byGoal: groupByGoal(goals, links, totalsMap, channelsById),
    byWeekday: groupByWeekday(messageRows, tz),
    byPublishHour: groupByPublishHour(messageRows, tz),
  };
}
