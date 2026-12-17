import { readConfig, type SdkConfig } from "./config.js";
import { sendEvent } from "./transport.js";
import { getOrCreateVisitorId } from "./visitor.js";

export interface TrackOptions {
  value?: number;
}

export interface MetricsApi {
  track: (name: string, options?: TrackOptions) => void;
}

declare global {
  interface Window {
    mt?: MetricsApi;
  }
}

const ENTRY_KEY = "mt_entry";

function hasRecordedKey(key: string, storage?: Storage): boolean {
  const target = storage ?? (typeof sessionStorage !== "undefined" ? sessionStorage : undefined);
  if (!target) return false;
  try {
    return target.getItem(key) === "1";
  } catch {
    return false;
  }
}

function markKeyRecorded(key: string, storage?: Storage): void {
  const target = storage ?? (typeof sessionStorage !== "undefined" ? sessionStorage : undefined);
  if (!target) return;
  try {
    target.setItem(key, "1");
  } catch {
    // Ignorar si sessionStorage no está disponible.
  }
}

function hasRecordedVisit(code: string, storage?: Storage): boolean {
  return hasRecordedKey(`mt_visit_${code}`, storage);
}

function markVisitRecorded(code: string, storage?: Storage): void {
  markKeyRecorded(`mt_visit_${code}`, storage);
}

export function createMetricsApi(
  config: SdkConfig | null,
  deps?: {
    localStorage?: Storage;
    sessionStorage?: Storage;
    fetch?: typeof fetch;
    referrer?: string;
  },
): MetricsApi {
  if (!config) {
    return { track: () => {} };
  }

  const visitorId = getOrCreateVisitorId(deps?.localStorage);
  const referrer =
    deps?.referrer ??
    (typeof document !== "undefined" ? document.referrer : "");

  if (!hasRecordedKey(ENTRY_KEY, deps?.sessionStorage)) {
    markKeyRecorded(ENTRY_KEY, deps?.sessionStorage);
    void sendEvent(
      config.apiUrl,
      config.publicKey,
      {
        type: "entry",
        visitorId,
        path: config.landingPath,
        viaMessage: Boolean(config.mtCode),
        ...(referrer.trim() ? { referrer: referrer.trim() } : {}),
        ts: new Date().toISOString(),
      },
      deps?.fetch,
    );
  }

  if (config.mtCode && !hasRecordedVisit(config.mtCode, deps?.sessionStorage)) {
    markVisitRecorded(config.mtCode, deps?.sessionStorage);
    void sendEvent(
      config.apiUrl,
      config.publicKey,
      {
        type: "visit",
        code: config.mtCode,
        visitorId,
        path: config.landingPath,
        ts: new Date().toISOString(),
      },
      deps?.fetch,
    );
  }

  return {
    track(name: string, options?: TrackOptions) {
      const trimmed = name?.trim();
      if (!trimmed) return;
      void sendEvent(
        config.apiUrl,
        config.publicKey,
        {
          type: "conversion",
          visitorId,
          name: trimmed,
          ...(typeof options?.value === "number" ? { value: options.value } : {}),
          ts: new Date().toISOString(),
        },
        deps?.fetch,
      );
    },
  };
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  window.mt = createMetricsApi(readConfig(document, window.location));
}
