export const META_SK = "META";
export const CHANNEL_PREFIX = "CHANNEL#";
export const GOAL_PREFIX = "GOAL#";
export const MESSAGE_PREFIX = "MSG#";
export const LINK_PREFIX = "LINK#";
export const CLICK_PREFIX = "CLICK#";
export const PREVIEW_PREFIX = "PREVIEW#";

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

export function linkSk(code: string): string {
  return `${LINK_PREFIX}${code}`;
}

export function linkLookupPk(code: string): string {
  return `${LINK_PREFIX}${code}`;
}

export function linkEventsPk(tenantId: string, code: string): string {
  return `${tenantPk(tenantId)}#${linkSk(code)}`;
}

export function clickSk(ts: string, id: string): string {
  return `${CLICK_PREFIX}${ts}#${id}`;
}

export function previewSk(ts: string, id: string): string {
  return `${PREVIEW_PREFIX}${ts}#${id}`;
}
