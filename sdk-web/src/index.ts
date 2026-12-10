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

function hasRecordedVisit(code: string, storage?: Storage): boolean {
  const target = storage ?? (typeof sessionStorage !== "undefined" ? sessionStorage : undefined);
  if (!target) return false;
  try {
    return target.getItem(`mt_visit_${code}`) === "1";
  } catch {
    return false;
  }
}

function markVisitRecorded(code: string, storage?: Storage): void {
  const target = storage ?? (typeof sessionStorage !== "undefined" ? sessionStorage : undefined);
  if (!target) return;
  try {
    target.setItem(`mt_visit_${code}`, "1");
  } catch {
    // Ignorar si sessionStorage no está disponible.
  }
}

export function createMetricsApi(
  config: SdkConfig | null,
  deps?: {
    localStorage?: Storage;
    sessionStorage?: Storage;
    fetch?: typeof fetch;
  },
): MetricsApi {
  if (!config) {
    return { track: () => {} };
  }

  const visitorId = getOrCreateVisitorId(deps?.localStorage);

  if (config.mtCode && !hasRecordedVisit(config.mtCode, deps?.sessionStorage)) {
    markVisitRecorded(config.mtCode, deps?.sessionStorage);
    void sendEvent(
      config.apiUrl,
      config.publicKey,
      {
        type: "visit",
        code: config.mtCode,
        visitorId,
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
