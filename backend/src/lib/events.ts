export const EVENT_TTL_SECONDS = 90 * 24 * 60 * 60;
export const MAX_USER_AGENT_LENGTH = 512;

export function eventExpiresAt(now: Date): number {
  return Math.floor(now.getTime() / 1000) + EVENT_TTL_SECONDS;
}

export function truncateUserAgent(userAgent: string): string {
  return userAgent.slice(0, MAX_USER_AGENT_LENGTH);
}
