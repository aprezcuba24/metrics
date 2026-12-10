export type DeviceType = "mobile" | "tablet" | "desktop" | "unknown";
export type OsType = "android" | "ios" | "windows" | "macos" | "linux" | "other";

export interface ParsedUserAgent {
  device: DeviceType;
  os: OsType;
}

export function parseDevice(userAgent: string): DeviceType {
  const ua = userAgent.trim().toLowerCase();
  if (!ua) {
    return "unknown";
  }
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/.test(ua)) {
    return "tablet";
  }
  if (/iphone|ipod|android.*mobi|windows phone|blackberry|bb10|mobile/.test(ua)) {
    return "mobile";
  }
  if (/windows nt|macintosh|mac os x|x11|linux|cros/.test(ua)) {
    return "desktop";
  }
  return "unknown";
}

export function parseOs(userAgent: string): OsType {
  const ua = userAgent.trim().toLowerCase();
  if (!ua) {
    return "other";
  }
  if (/android/.test(ua)) {
    return "android";
  }
  if (/iphone|ipad|ipod|cpu os|iphone os/.test(ua)) {
    return "ios";
  }
  if (/windows/.test(ua)) {
    return "windows";
  }
  if (/macintosh|mac os x/.test(ua)) {
    return "macos";
  }
  if (/linux|x11|cros/.test(ua)) {
    return "linux";
  }
  return "other";
}

export function parseUserAgent(userAgent?: string): ParsedUserAgent {
  const value = userAgent ?? "";
  return {
    device: parseDevice(value),
    os: parseOs(value),
  };
}
