import { createHash } from "node:crypto";

export const META_SK = "META";
export const CHANNEL_PREFIX = "CHANNEL#";
export const GOAL_PREFIX = "GOAL#";
export const FUNNEL_PREFIX = "FUNNEL#";
export const MESSAGE_PREFIX = "MSG#";
export const LINK_PREFIX = "LINK#";
export const PUBKEY_PREFIX = "PUBKEY#";
export const APIKEY_PREFIX = "APIKEY#";
export const CLICK_PREFIX = "CLICK#";
export const PREVIEW_PREFIX = "PREVIEW#";
export const VISIT_PREFIX = "VISIT#";
export const CONVERSION_PREFIX = "CONV#";
export const ATTR_PREFIX = "ATTR#";
export const VISITOR_PREFIX = "VISITOR#";
export const STATS_PREFIX = "STATS#";
export const STATS_TOTAL_SK = "STATS#TOTAL";
export const STATS_HOUR_PREFIX = "STATS#H#";
export const STATS_DIM_PREFIX = "STATS#D#";
export const ENTRY_PREFIX = "ENTRY#";
export const GOAL_EVENT_PREFIX = "EVENT#";
export const ORDER_PREFIX = "ORDER#";
export const STATS_PAGE_DAY_PREFIX = "STATS#PD#";
export const STATS_EVENT_DAY_PREFIX = "STATS#ED#";
export const STATS_ITEM_DAY_PREFIX = "STATS#ID#";
export const JOURNEY_PREFIX = "JOURNEY#";
export const STATS_FUNNEL_DAY_PREFIX = "STATS#FD#";
export const STATS_FUNNEL_ITEM_PREFIX = "STATS#FI#";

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

export function funnelGoalPrefix(goalId: string): string {
  return `${FUNNEL_PREFIX}${goalId}#`;
}

export function funnelSk(goalId: string, funnelId: string): string {
  return `${funnelGoalPrefix(goalId)}${funnelId}`;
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

export function publicKeyLookupPk(publicKey: string): string {
  return `${PUBKEY_PREFIX}${publicKey}`;
}

export function apiKeySk(keyId: string): string {
  return `${APIKEY_PREFIX}${keyId}`;
}

export function apiKeyLookupPk(keyHash: string): string {
  return `${APIKEY_PREFIX}${keyHash}`;
}

export function visitSk(ts: string, id: string): string {
  return `${VISIT_PREFIX}${ts}#${id}`;
}

export function conversionSk(ts: string, id: string): string {
  return `${CONVERSION_PREFIX}${ts}#${id}`;
}

export function attributionSk(visitorId: string): string {
  return `${ATTR_PREFIX}${visitorId}`;
}

export function visitorSk(visitorKey: string): string {
  return `${VISITOR_PREFIX}${visitorKey}`;
}

export function statsTotalSk(): string {
  return STATS_TOTAL_SK;
}

export function statsHourSk(hour: string): string {
  return `${STATS_HOUR_PREFIX}${hour}`;
}

export function entriesPk(tenantId: string): string {
  return `${tenantPk(tenantId)}#ENTRIES`;
}

export function visitorEventsPk(tenantId: string, visitorId: string): string {
  return `${tenantPk(tenantId)}#${VISITOR_PREFIX}${visitorId}`;
}

export function goalEventSk(tsUtc: string, id: string): string {
  return `${GOAL_EVENT_PREFIX}${tsUtc}#${id}`;
}

export function orderPk(
  tenantId: string,
  siteKey: string,
  type: string,
  name: string,
  orderId: string,
): string {
  return `${tenantPk(tenantId)}#${ORDER_PREFIX}${siteKey}#${type}#${name}#${orderId}`;
}

export function entrySk(ts: string, id: string): string {
  return `${ENTRY_PREFIX}${ts}#${id}`;
}

export function pagesStatsPk(tenantId: string): string {
  return `${tenantPk(tenantId)}#PAGES`;
}

export function siteStatsPk(tenantId: string, siteKey: string): string {
  return `${tenantPk(tenantId)}#SITE#${siteKey}`;
}

export function goalFunnelStatsPk(tenantId: string, goalId: string): string {
  return `${tenantPk(tenantId)}#GOAL#${goalId}`;
}

export function journeySk(
  goalId: string,
  funnelId: string,
  version: number,
): string {
  return `${JOURNEY_PREFIX}${goalId}#${funnelId}#${version}`;
}

export function funnelDaySk(
  funnelId: string,
  version: number,
  day: string,
): string {
  return `${funnelDayPrefix(funnelId, version)}${day}`;
}

export function funnelDayPrefix(funnelId: string, version: number): string {
  return `${STATS_FUNNEL_DAY_PREFIX}${funnelId}#${version}#`;
}

export function funnelItemDaySk(
  funnelId: string,
  version: number,
  day: string,
  itemHash: string,
): string {
  return `${funnelItemDayPrefix(funnelId, version)}${day}#${itemHash}`;
}

export function funnelItemDayPrefix(funnelId: string, version: number): string {
  return `${STATS_FUNNEL_ITEM_PREFIX}${funnelId}#${version}#`;
}

export function goalEventDaySk(
  day: string,
  type: string,
  name: string,
): string {
  return `${STATS_EVENT_DAY_PREFIX}${day}#${type}#${name}`;
}

export function goalItemDaySk(
  day: string,
  type: string,
  name: string,
  itemHash: string,
): string {
  return `${STATS_ITEM_DAY_PREFIX}${day}#${type}#${name}#${itemHash}`;
}

/** Hash estable del tipo y el identificador del elemento, apto para la clave. */
export function itemHash(itemType: string, itemId: string): string {
  return createHash("sha256")
    .update(JSON.stringify([itemType, itemId]))
    .digest("hex");
}

export function pageDaySk(
  day: string,
  siteKey: string,
  path: string,
): string {
  return `${STATS_PAGE_DAY_PREFIX}${day}#${siteKey}#${path}`;
}

export function statsDimSk(
  dim: "device" | "os" | "country" | "page",
  value: string,
): string {
  return `${STATS_DIM_PREFIX}${dim}#${value}`;
}
