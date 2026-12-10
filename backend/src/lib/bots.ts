const PREVIEW_BOT_PATTERNS = [
  /facebookexternalhit/i,
  /facebot/i,
  /twitterbot/i,
  /whatsapp/i,
  /telegrambot/i,
  /slackbot/i,
  /discordbot/i,
  /linkedinbot/i,
  /googlebot/i,
  /bingbot/i,
  /pinterestbot/i,
  /applebot/i,
  /embedly/i,
  /quora link preview/i,
  /skypeuripreview/i,
  /vkshare/i,
  /redditbot/i,
];

export function isPreviewBot(userAgent?: string | null): boolean {
  if (!userAgent || userAgent.trim().length === 0) {
    return true;
  }
  return PREVIEW_BOT_PATTERNS.some((pattern) => pattern.test(userAgent));
}
