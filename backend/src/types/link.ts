import type { GoalType } from "./goal.js";

export type LinkKind = "short" | "app";

export interface Link {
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
}

export interface LinkView extends Link {
  kind: LinkKind;
  url: string;
}
