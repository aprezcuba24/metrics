import { splitLandingPath } from "../lib/events.js";
import { notFound } from "../lib/http.js";
import { goalSiteKeys, siteDisplayName } from "../lib/site.js";
import { listChannels } from "../repositories/channels.js";
import { getGoal, listGoals } from "../repositories/goals.js";
import {
  listLinksByGoal,
  listLinksByMessage,
  listTenantLinks,
} from "../repositories/links.js";
import { getMessage, listMessages } from "../repositories/messages.js";
import {
  batchGetTotals,
  queryDimensions,
  queryFunnelDays,
  queryFunnelItemDays,
  queryGoalEventDays,
  queryGoalItemDays,
  queryHourly,
  queryPageDays,
  type FunnelDayRecord,
  type FunnelItemDayRecord,
  type GoalEventDayRecord,
  type GoalItemDayRecord,
} from "../repositories/stats.js";
import type { Channel } from "../types/channel.js";
import type { Funnel } from "../types/funnel.js";
import type { Goal } from "../types/goal.js";
import type { Link } from "../types/link.js";
import type { Message } from "../types/message.js";
import { listGoalFunnels } from "./funnels.js";
import type {
  BreakdownItem,
  ChannelComparisonRow,
  ChannelPagesBreakdown,
  CounterTotals,
  DimensionRecord,
  GoalChannelRow,
  GoalComparisonRow,
  GoalEventItemRow,
  GoalEventRow,
  GoalFunnelItemStats,
  GoalFunnelStats,
  GoalMessageRow,
  GoalSessions,
  GoalStatsResponse,
  HourlyBucket,
  KpiSummary,
  LinkStatsRow,
  LinkTotalRecord,
  MessageOverviewRow,
  MessageStatsResponse,
  OverviewStatsResponse,
  PageEntryRow,
  PagesSiteRow,
  PagesStatsResponse,
  StatsBreakdown,
  TimeComparisonRow,
} from "../types/stats.js";
import { GOAL_STATS_LIMIT, PAGES_STATS_LIMIT } from "../types/stats.js";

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
  const page = new Map<string, number>();
  const targets: Record<DimensionRecord["dimension"], Map<string, number>> = {
    device,
    os,
    country,
    page,
  };

  for (const rec of records) {
    const target = targets[rec.dimension];
    if (!target) continue;
    target.set(rec.value, (target.get(rec.value) ?? 0) + rec.count);
  }

  return {
    device: sortBreakdown(device),
    os: sortBreakdown(os),
    country: sortBreakdown(country),
    page: sortBreakdown(page),
  };
}

export function buildPagesByChannel(
  links: Link[],
  dimsByLink: DimensionRecord[][],
  channelsById: Map<string, Channel>,
): ChannelPagesBreakdown[] {
  const byChannel = new Map<string, Map<string, number>>();

  links.forEach((link, index) => {
    for (const rec of dimsByLink[index] ?? []) {
      if (rec.dimension !== "page") continue;
      const pages = byChannel.get(link.channelId) ?? new Map<string, number>();
      pages.set(rec.value, (pages.get(rec.value) ?? 0) + rec.count);
      byChannel.set(link.channelId, pages);
    }
  });

  const rows: ChannelPagesBreakdown[] = [];
  for (const [channelId, pages] of byChannel) {
    const channel = channelsById.get(channelId);
    const items = sortBreakdown(pages);
    rows.push({
      channelId,
      channelName: channel?.name ?? "Canal eliminado",
      channelNetwork: channel?.network ?? "other",
      total: items.reduce((sum, item) => sum + item.count, 0),
      items,
    });
  }

  return rows
    .filter((row) => row.total > 0)
    .sort(
      (a, b) => b.total - a.total || a.channelName.localeCompare(b.channelName),
    );
}

function dayStringsBack(days: number, now: Date): { from: string; to: string } {
  const to = now.toISOString().slice(0, 10);
  const start = new Date(now.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
  return { from: start.toISOString().slice(0, 10), to };
}

function pageSourceCounts(input: {
  entries: number;
  viaMessage: number;
  google: number;
  ai: number;
  referral: number;
}): Pick<PageEntryRow, "viaMessage" | "direct" | "google" | "ai" | "referral"> {
  const viaMessage = input.viaMessage;
  const google = input.google;
  const ai = input.ai;
  const referral = input.referral;
  return {
    viaMessage,
    google,
    ai,
    referral,
    direct: Math.max(0, input.entries - viaMessage - google - ai - referral),
  };
}

function toPageEntryRow(input: {
  path: string;
  entries: number;
  viaMessage: number;
  google: number;
  ai: number;
  referral: number;
}): PageEntryRow {
  const { pathname, params } = splitLandingPath(input.path);
  return {
    path: input.path,
    pathname,
    params,
    entries: input.entries,
    ...pageSourceCounts(input),
  };
}

export async function getPagesStats(
  tenantId: string,
  days: number,
  now = new Date(),
): Promise<PagesStatsResponse> {
  const { from, to } = dayStringsBack(days, now);
  const [records, goals] = await Promise.all([
    queryPageDays(tenantId, from, to),
    listGoals(tenantId),
  ]);

  type Acc = {
    entries: number;
    viaMessage: number;
    google: number;
    ai: number;
    referral: number;
  };
  const bySite = new Map<string, Map<string, Acc>>();

  for (const rec of records) {
    const paths = bySite.get(rec.siteKey) ?? new Map<string, Acc>();
    const row = paths.get(rec.path) ?? {
      entries: 0,
      viaMessage: 0,
      google: 0,
      ai: 0,
      referral: 0,
    };
    row.entries += rec.entries;
    row.viaMessage += rec.viaMessage;
    row.google += rec.google;
    row.ai += rec.ai;
    row.referral += rec.referral;
    paths.set(rec.path, row);
    bySite.set(rec.siteKey, paths);
  }

  const sites: PagesSiteRow[] = [];
  let totalEntries = 0;

  for (const [siteKey, paths] of bySite) {
    const pages = Array.from(paths.entries())
      .map(([path, counts]) => toPageEntryRow({ path, ...counts }))
      .sort((a, b) => b.entries - a.entries || a.path.localeCompare(b.path));
    const entries = pages.reduce((sum, row) => sum + row.entries, 0);
    totalEntries += entries;
    sites.push({
      siteKey,
      name: siteDisplayName(siteKey, goals),
      entries,
      pages: pages.slice(0, PAGES_STATS_LIMIT),
    });
  }

  sites.sort(
    (a, b) => b.entries - a.entries || a.name.localeCompare(b.name),
  );

  return { days, totalEntries, sites };
}

function totalsFromHourly(buckets: HourlyBucket[]): CounterTotals {
  return sumTotals(buckets);
}

function hasGoalActivity(totals: CounterTotals): boolean {
  return totals.clicks > 0 || totals.visits > 0 || totals.conversions > 0;
}

function addTotals(
  map: Map<string, CounterTotals>,
  key: string,
  totals: CounterTotals,
): void {
  map.set(key, sumTotals([map.get(key) ?? emptyTotals(), totals]));
}

function sortByUniqueVisitors<
  T extends CounterTotals & { name?: string; title?: string },
>(rows: T[]): T[] {
  return rows.sort(
    (a, b) =>
      b.uniqueVisitors - a.uniqueVisitors ||
      (a.title ?? a.name ?? "").localeCompare(b.title ?? b.name ?? ""),
  );
}

function buildGoalSessions(
  records: Array<{
    siteKey: string;
    entries: number;
    viaMessage: number;
    google: number;
    ai: number;
    referral: number;
  }>,
  siteKeys: Set<string>,
): GoalSessions {
  const acc = {
    entries: 0,
    viaMessage: 0,
    google: 0,
    ai: 0,
    referral: 0,
  };
  for (const rec of records) {
    if (!siteKeys.has(rec.siteKey)) continue;
    acc.entries += rec.entries;
    acc.viaMessage += rec.viaMessage;
    acc.google += rec.google;
    acc.ai += rec.ai;
    acc.referral += rec.referral;
  }
  const sources = pageSourceCounts(acc);
  return {
    total: acc.entries,
    viaMessage: sources.viaMessage,
    direct: sources.direct,
    google: sources.google,
    ai: sources.ai,
    referral: sources.referral,
  };
}

function eventKey(type: string, name: string): string {
  return `${type}\0${name}`;
}

function buildGoalEvents(
  eventDays: GoalEventDayRecord[],
  itemDays: GoalItemDayRecord[],
): GoalEventRow[] {
  const events = new Map<
    string,
    { type: "event" | "conversion"; name: string; count: number; value: number }
  >();

  for (const rec of eventDays) {
    const key = eventKey(rec.type, rec.name);
    const row = events.get(key) ?? {
      type: rec.type,
      name: rec.name,
      count: 0,
      value: 0,
    };
    row.count += rec.count;
    row.value += rec.value;
    events.set(key, row);
  }

  type ItemAcc = {
    id?: string;
    type?: string;
    name?: string;
    nameDay: string;
    count: number;
    value: number;
  };
  const itemsByEvent = new Map<string, Map<string, ItemAcc>>();

  for (const rec of itemDays) {
    const key = eventKey(rec.type, rec.name);
    const items = itemsByEvent.get(key) ?? new Map<string, ItemAcc>();
    const row = items.get(rec.hash) ?? { nameDay: "", count: 0, value: 0 };
    row.count += rec.count;
    row.value += rec.value;
    if (!row.id && rec.itemId) row.id = rec.itemId;
    if (!row.type && rec.itemType) row.type = rec.itemType;
    if (rec.itemName && rec.day >= row.nameDay) {
      row.name = rec.itemName;
      row.nameDay = rec.day;
    }
    items.set(rec.hash, row);
    itemsByEvent.set(key, items);
  }

  return Array.from(events.values())
    .map((event) => {
      const items = Array.from(
        itemsByEvent.get(eventKey(event.type, event.name))?.values() ?? [],
      )
        .map(
          (item): GoalEventItemRow => ({
            ...(item.id ? { id: item.id } : {}),
            ...(item.type ? { type: item.type } : {}),
            ...(item.name ? { name: item.name } : {}),
            count: item.count,
            value: item.value,
          }),
        )
        .sort(
          (a, b) =>
            b.count - a.count ||
            (a.name ?? a.id ?? "").localeCompare(b.name ?? b.id ?? ""),
        )
        .slice(0, GOAL_STATS_LIMIT);
      return { ...event, items };
    })
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.type.localeCompare(b.type) ||
        a.name.localeCompare(b.name),
    );
}

function buildFunnelStats(
  funnel: Funnel,
  days: FunnelDayRecord[],
  itemDays: FunnelItemDayRecord[],
): GoalFunnelStats {
  const counts = funnel.steps.map((_, index) =>
    days.reduce((sum, rec) => sum + (rec.steps[index] ?? 0), 0),
  );
  const completed = counts[counts.length - 1] ?? 0;

  type ItemAcc = {
    id?: string;
    type?: string;
    name?: string;
    nameDay: string;
    count: number;
  };
  const byHash = new Map<string, ItemAcc>();
  for (const rec of itemDays) {
    const row = byHash.get(rec.hash) ?? { nameDay: "", count: 0 };
    row.count += rec.count;
    if (!row.id && rec.itemId) row.id = rec.itemId;
    if (!row.type && rec.itemType) row.type = rec.itemType;
    if (rec.itemName && rec.day >= row.nameDay) {
      row.name = rec.itemName;
      row.nameDay = rec.day;
    }
    byHash.set(rec.hash, row);
  }

  const merged = Array.from(byHash.values());
  const withItem = merged.reduce((sum, item) => sum + item.count, 0);
  const items = merged
    .map(
      (item): GoalFunnelItemStats => ({
        ...(item.id ? { id: item.id } : {}),
        ...(item.type ? { type: item.type } : {}),
        ...(item.name ? { name: item.name } : {}),
        count: item.count,
      }),
    )
    .sort(
      (a, b) =>
        b.count - a.count ||
        (a.name ?? a.id ?? "").localeCompare(b.name ?? b.id ?? ""),
    )
    .slice(0, GOAL_STATS_LIMIT);

  return {
    id: funnel.id,
    version: funnel.version,
    steps: funnel.steps.map((name, index) => ({
      name,
      count: counts[index] ?? 0,
    })),
    completed,
    completedWithoutItem: Math.max(0, completed - withItem),
    items,
  };
}

async function loadGoalFunnelStats(
  tenantId: string,
  goalId: string,
  from: string,
  to: string,
): Promise<GoalFunnelStats[] | null> {
  try {
    const funnels = await listGoalFunnels(tenantId, goalId);
    return await Promise.all(
      funnels.map(async (funnel) => {
        const [days, itemDays] = await Promise.all([
          queryFunnelDays(tenantId, goalId, funnel.id, funnel.version, from, to),
          queryFunnelItemDays(
            tenantId,
            goalId,
            funnel.id,
            funnel.version,
            from,
            to,
          ),
        ]);
        return buildFunnelStats(funnel, days, itemDays);
      }),
    );
  } catch (err) {
    console.error("Error leyendo embudos del objetivo", err);
    return null;
  }
}

export async function getGoalStats(
  tenantId: string,
  goalId: string,
  days: number,
  now = new Date(),
): Promise<GoalStatsResponse> {
  const goal = await getGoal(tenantId, goalId);
  if (!goal) {
    throw notFound("Objetivo no encontrado");
  }

  const { from, to } = dayStringsBack(days, now);
  const links = await listLinksByGoal(tenantId, goalId);
  const isApp = goal.type === "app";
  const siteKeyList = isApp ? goalSiteKeys(goal) : [];
  const siteKeys = new Set(siteKeyList);

  const [
    messages,
    channels,
    hourlyByLink,
    pageDays,
    eventDayLists,
    itemDayLists,
    funnels,
  ] = await Promise.all([
      listMessages(tenantId),
      listChannels(tenantId),
      Promise.all(
        links.map((link) =>
          queryHourly(tenantId, link.code, `${from}T00`, `${to}T23`),
        ),
      ),
      isApp ? queryPageDays(tenantId, from, to) : Promise.resolve([]),
      isApp
        ? Promise.all(
            siteKeyList.map((siteKey) =>
              queryGoalEventDays(tenantId, siteKey, from, to),
            ),
          )
        : Promise.resolve([]),
      isApp
        ? Promise.all(
            siteKeyList.map((siteKey) =>
              queryGoalItemDays(tenantId, siteKey, from, to),
            ),
          )
        : Promise.resolve([]),
      isApp
        ? loadGoalFunnelStats(tenantId, goalId, from, to)
        : Promise.resolve([]),
    ]);

  const messagesById = new Map(messages.map((message) => [message.id, message]));
  const channelsById = new Map(channels.map((channel) => [channel.id, channel]));
  const totalsByMessage = new Map<string, CounterTotals>();
  const totalsByChannel = new Map<string, CounterTotals>();
  const linkTotals: CounterTotals[] = [];

  links.forEach((link, index) => {
    const totals = totalsFromHourly(hourlyByLink[index] ?? []);
    linkTotals.push(totals);
    addTotals(totalsByMessage, link.messageId, totals);
    addTotals(totalsByChannel, link.channelId, totals);
  });

  const totals = sumTotals(linkTotals);
  const joinIntent = goal.type === "app" ? 0 : totals.uniqueVisitors;

  const messageRows: GoalMessageRow[] = sortByUniqueVisitors(
    Array.from(totalsByMessage.entries())
      .filter(([, row]) => hasGoalActivity(row))
      .map(([messageId, row]) => ({
        messageId,
        title: messagesById.get(messageId)?.title ?? "Mensaje eliminado",
        ...row,
      })),
  ).slice(0, GOAL_STATS_LIMIT);

  const channelRows: GoalChannelRow[] = sortByUniqueVisitors(
    Array.from(totalsByChannel.entries())
      .filter(([, row]) => hasGoalActivity(row))
      .map(([channelId, row]) => ({
        channelId,
        name: channelsById.get(channelId)?.name ?? "Canal eliminado",
        ...row,
      })),
  );

  return {
    goal: {
      id: goal.id,
      name: goal.name,
      type: goal.type,
      url: goal.url,
    },
    days,
    from,
    to,
    totals: { ...totals, joinIntent },
    sessions: isApp ? buildGoalSessions(pageDays, siteKeys) : null,
    messages: messageRows,
    channels: channelRows,
    events: isApp
      ? buildGoalEvents(eventDayLists.flat(), itemDayLists.flat())
      : [],
    funnels,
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
    pagesByChannel: buildPagesByChannel(links, dimResults, channelsById),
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
