export type EntrySource =
  | "message"
  | "direct"
  | "google"
  | "ai"
  | "referral";

const PAID_GOOGLE_PARAMS = [
  "gclid",
  "gbraid",
  "wbraid",
  "gad_source",
  "dclid",
] as const;

const AI_HOSTS = new Set([
  "chat.openai.com",
  "chatgpt.com",
  "www.chatgpt.com",
  "perplexity.ai",
  "www.perplexity.ai",
  "claude.ai",
  "www.claude.ai",
  "gemini.google.com",
  "copilot.microsoft.com",
  "www.copilot.microsoft.com",
]);

const AI_ANDROID_PACKAGES = new Set([
  "com.openai.chatgpt",
  "ai.perplexity.app.android",
  "com.anthropic.claude",
  "com.google.android.apps.bard",
  "com.microsoft.copilot",
]);

const GOOGLE_SEARCH_ANDROID = "com.google.android.googlequicksearchbox";

function hasPaidGoogleParams(path: string): boolean {
  try {
    const url = new URL(path, "http://x");
    return PAID_GOOGLE_PARAMS.some((name) => url.searchParams.has(name));
  } catch {
    return false;
  }
}

export function isGoogleSearchHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "gemini.google.com") return false;
  if (host === "google.com") return true;
  if (host.startsWith("www.google.")) return true;
  if (host.startsWith("google.")) return true;
  return false;
}

export function isAiHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (AI_HOSTS.has(host)) return true;
  if (host.endsWith(".perplexity.ai")) return true;
  return false;
}

/**
 * Clasifica la fuente de una entrada. `viaMessage` gana.
 * El referrer no se persiste: solo se usa aquí.
 */
export function classifyEntrySource(input: {
  viaMessage: boolean;
  referrer?: string;
  path: string;
  siteOrigin?: string;
}): EntrySource {
  if (input.viaMessage) return "message";

  const raw = input.referrer?.trim() ?? "";
  if (!raw) return "direct";

  const lower = raw.toLowerCase();
  if (lower.startsWith("android-app://")) {
    const pkg =
      lower.slice("android-app://".length).split("/")[0]?.split("?")[0] ?? "";
    if (pkg === GOOGLE_SEARCH_ANDROID) {
      return hasPaidGoogleParams(input.path) ? "referral" : "google";
    }
    if (AI_ANDROID_PACKAGES.has(pkg)) return "ai";
    return "referral";
  }

  let refUrl: URL;
  try {
    refUrl = new URL(raw);
  } catch {
    return "direct";
  }

  if (input.siteOrigin && refUrl.origin === input.siteOrigin) {
    return "direct";
  }

  const host = refUrl.hostname.toLowerCase();
  if (isAiHost(host)) return "ai";
  if (isGoogleSearchHost(host)) {
    return hasPaidGoogleParams(input.path) ? "referral" : "google";
  }
  return "referral";
}
