import { z } from "zod";

export const CHANNEL_NETWORKS = [
  "facebook",
  "instagram",
  "x",
  "whatsapp",
  "telegram",
  "other",
] as const;

export type ChannelNetwork = (typeof CHANNEL_NETWORKS)[number];

export interface Channel {
  id: string;
  tenantId: string;
  name: string;
  network: ChannelNetwork;
  audienceSize: number;
  createdAt: string;
  updatedAt: string;
}

export const createChannelSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(120),
  network: z.enum(CHANNEL_NETWORKS),
  audienceSize: z.number().int().min(0, "La audiencia debe ser >= 0"),
});

export const updateChannelSchema = createChannelSchema;

export type CreateChannelInput = z.infer<typeof createChannelSchema>;
export type UpdateChannelInput = z.infer<typeof updateChannelSchema>;
