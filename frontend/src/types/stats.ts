import type { ChannelNetwork } from "./channel";
import type { GoalType } from "./goal";

export interface CounterTotals {
  clicks: number;
  previews: number;
  visits: number;
  uniqueVisitors: number;
  conversions: number;
  conversionValue: number;
}

export interface HourlyBucket extends CounterTotals {
  hour: string;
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
