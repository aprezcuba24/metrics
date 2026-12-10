import { z } from "zod";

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

const uniqueIds = (label: string) =>
  z
    .array(z.string().trim().min(1))
    .min(1, `Debe seleccionar al menos un ${label}`)
    .transform((ids) => Array.from(new Set(ids)));

export const createMessageSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(160),
  text: z.string().trim().min(1, "El texto es obligatorio").max(4000),
  publishedAt: z
    .string()
    .datetime({ offset: true, message: "Fecha de publicación inválida" })
    .nullable()
    .optional(),
  channelIds: uniqueIds("canal"),
  goalIds: uniqueIds("objetivo"),
});

export const updateMessageSchema = createMessageSchema;

export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type UpdateMessageInput = z.infer<typeof updateMessageSchema>;
