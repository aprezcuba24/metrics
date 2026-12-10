export const META_SK = "META";
export const CHANNEL_PREFIX = "CHANNEL#";
export const GOAL_PREFIX = "GOAL#";
export const MESSAGE_PREFIX = "MSG#";

export function tenantPk(tenantId: string): string {
  return `TENANT#${tenantId}`;
}

export function localUserPk(email: string): string {
  return `LOCALUSER#${email.toLowerCase()}`;
}

export function channelSk(channelId: string): string {
  return `${CHANNEL_PREFIX}${channelId}`;
}

export function goalSk(goalId: string): string {
  return `${GOAL_PREFIX}${goalId}`;
}

export function messageSk(messageId: string): string {
  return `${MESSAGE_PREFIX}${messageId}`;
}
