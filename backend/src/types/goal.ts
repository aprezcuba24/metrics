import { z } from "zod";

export const GOAL_TYPES = ["whatsapp_group", "telegram", "app"] as const;

export type GoalType = (typeof GOAL_TYPES)[number];

export interface Goal {
  id: string;
  tenantId: string;
  name: string;
  type: GoalType;
  url: string;
  createdAt: string;
  updatedAt: string;
}

export const createGoalSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(120),
  type: z.enum(GOAL_TYPES),
  url: z.string().trim().url("La URL no es válida"),
});

export const updateGoalSchema = createGoalSchema;

export type CreateGoalInput = z.infer<typeof createGoalSchema>;
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;
