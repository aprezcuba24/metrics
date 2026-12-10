export const GOAL_TYPES = ["whatsapp_group", "telegram", "app"] as const;

export type GoalType = (typeof GOAL_TYPES)[number];

export const GOAL_TYPE_LABELS: Record<GoalType, string> = {
  whatsapp_group: "Grupo de WhatsApp",
  telegram: "Telegram",
  app: "Aplicación",
};

export interface Goal {
  id: string;
  tenantId: string;
  name: string;
  type: GoalType;
  url: string;
  createdAt: string;
  updatedAt: string;
}

export interface GoalInput {
  name: string;
  type: GoalType;
  url: string;
}
