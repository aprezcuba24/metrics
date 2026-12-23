export interface TenantSettings {
  tenantId: string;
  name: string;
  ownerEmail: string;
  publicKey: string;
  allowedOrigins: string[];
  createdAt: string;
}

export type ChannelNetwork =
  | "facebook"
  | "instagram"
  | "x"
  | "whatsapp"
  | "telegram"
  | "other";

export interface Channel {
  id: string;
  tenantId: string;
  name: string;
  network: ChannelNetwork;
  audienceSize: number;
  createdAt: string;
  updatedAt: string;
}

export type GoalType = "whatsapp_group" | "telegram" | "app";

export interface Goal {
  id: string;
  tenantId: string;
  name: string;
  type: GoalType;
  url: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  tenantId: string;
  title: string;
  text: string;
  publishedAt: string | null;
  channelIds: string[];
  goalIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type LinkKind = "short" | "app";

export interface LinkView {
  code: string;
  tenantId: string;
  messageId: string;
  channelId: string;
  goalId: string;
  goalType: GoalType;
  targetUrl: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  kind: LinkKind;
  url: string;
}

export interface ItemsResponse<T> {
  items: T[];
}

export type FunnelWindowDays = 1 | 7 | 30;

export interface Funnel {
  id: string;
  tenantId: string;
  goalId: string;
  name: string;
  steps: string[];
  windowDays: FunnelWindowDays;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}
