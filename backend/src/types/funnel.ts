import { z } from "zod";

export const FUNNEL_WINDOW_DAYS = [1, 7, 30] as const;
export type FunnelWindowDays = (typeof FUNNEL_WINDOW_DAYS)[number];

export const MAX_FUNNELS_PER_GOAL = 5;
export const SALE_FUNNEL_ID = "sale";
export const SALE_FUNNEL_NAME = "Venta";
export const SALE_FUNNEL_STEPS = [
  "view_item",
  "add_to_cart",
  "begin_checkout",
  "purchase",
] as const;

const funnelStepSchema = z
  .string()
  .trim()
  .min(1, "El paso es obligatorio")
  .max(100, "El paso no puede superar 100 caracteres");

const funnelStepsSchema = z
  .array(funnelStepSchema)
  .min(2, "El embudo necesita al menos 2 pasos")
  .max(8, "El embudo admite como máximo 8 pasos")
  .superRefine((steps, ctx) => {
    const seen = new Set<string>();
    for (const [index, step] of steps.entries()) {
      if (seen.has(step)) {
        ctx.addIssue({
          code: "custom",
          path: [index],
          message: "Los pasos no se pueden repetir",
        });
        return;
      }
      seen.add(step);
    }
  });

const funnelNameSchema = z
  .string()
  .trim()
  .min(1, "El nombre es obligatorio")
  .max(120, "El nombre no puede superar 120 caracteres");

const funnelWindowDaysSchema = z.union(
  [
    z.literal(1),
    z.literal(7),
    z.literal(30),
  ],
  { error: "El plazo debe ser 1, 7 o 30 días" },
);

export const createFunnelSchema = z.object({
  name: funnelNameSchema,
  steps: funnelStepsSchema,
  windowDays: funnelWindowDaysSchema.optional().default(7),
});

export const updateFunnelSchema = z.object({
  name: funnelNameSchema,
  steps: funnelStepsSchema,
  windowDays: funnelWindowDaysSchema,
  active: z.boolean(),
});

export type CreateFunnelInput = z.infer<typeof createFunnelSchema>;
export type UpdateFunnelInput = z.infer<typeof updateFunnelSchema>;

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

export function saleFunnelTemplate(
  tenantId: string,
  goalId: string,
  createdAt: string,
  updatedAt: string,
): Funnel {
  return {
    id: SALE_FUNNEL_ID,
    tenantId,
    goalId,
    name: SALE_FUNNEL_NAME,
    steps: [...SALE_FUNNEL_STEPS],
    windowDays: 7,
    active: true,
    version: 1,
    createdAt,
    updatedAt,
  };
}
