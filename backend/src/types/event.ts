import type { GoalType } from "./goal.js";

export type LinkEventType = "click" | "preview";

export interface LinkEvent {
  id: string;
  type: LinkEventType;
  tenantId: string;
  code: string;
  messageId: string;
  channelId: string;
  goalId: string;
  goalType: GoalType;
  active: boolean;
  ts: string;
  visitorHash: string;
  userAgent: string;
  expiresAt: number;
}
