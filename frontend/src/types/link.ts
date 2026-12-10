import type { GoalType } from "./goal";

export type LinkKind = "short" | "app";

export interface MessageLink {
  code: string;
  tenantId: string;
  messageId: string;
  channelId: string;
  goalId: string;
  goalType: GoalType;
  targetUrl: string;
  active: boolean;
  kind: LinkKind;
  url: string;
  createdAt: string;
  updatedAt: string;
}
