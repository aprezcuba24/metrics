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

export interface MessageInput {
  title: string;
  text: string;
  publishedAt?: string | null;
  channelIds: string[];
  goalIds: string[];
}
