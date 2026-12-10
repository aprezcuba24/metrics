export const CHANNEL_NETWORKS = [
  "facebook",
  "instagram",
  "x",
  "whatsapp",
  "telegram",
  "other",
] as const;

export type ChannelNetwork = (typeof CHANNEL_NETWORKS)[number];

export const CHANNEL_NETWORK_LABELS: Record<ChannelNetwork, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  x: "X",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  other: "Otro",
};

export interface Channel {
  id: string;
  tenantId: string;
  name: string;
  network: ChannelNetwork;
  audienceSize: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChannelInput {
  name: string;
  network: ChannelNetwork;
  audienceSize: number;
}
