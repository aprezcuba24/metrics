import type { GoalType } from "./goal.js";

export type AggregatableEventType = "click" | "preview" | "visit" | "conversion";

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
  value?: number;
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
}
