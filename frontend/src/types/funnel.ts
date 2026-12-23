export const FUNNEL_WINDOW_DAYS = [1, 7, 30] as const;
export type FunnelWindowDays = (typeof FUNNEL_WINDOW_DAYS)[number];

export const MAX_FUNNELS_PER_GOAL = 5;
export const RECOMMENDED_EVENT_NAMES = [
  "view_item",
  "add_to_cart",
  "begin_checkout",
  "purchase",
  "share",
] as const;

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

export interface FunnelCreateInput {
  name: string;
  steps: string[];
  windowDays: FunnelWindowDays;
}

export interface FunnelUpdateInput extends FunnelCreateInput {
  active: boolean;
}
