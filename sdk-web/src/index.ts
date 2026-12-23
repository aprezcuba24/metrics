import { readConfig, type SdkConfig } from "./config.js";
import { sendEvent, type EventItem, type EventPayload } from "./transport.js";
import { getOrCreateVisitorId } from "./visitor.js";

export type { EventItem };

export interface EventItemInput {
  id?: string | number;
  type?: string;
  name?: string;
}

export interface EventOptions {
  item?: EventItemInput;
  method?: string;
  orderId?: string | number;
}

export interface TrackOptions extends EventOptions {
  value?: number;
}

export interface MetricsApi {
  track: (name: string, options?: TrackOptions) => void;
  event: (name: string, options?: EventOptions) => void;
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

function stringifyId(value: unknown): string | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : undefined;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

function stringifyText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function compactItem(item: EventItemInput | undefined): EventItem | undefined {
  if (!item || typeof item !== "object") return undefined;
  const compact: EventItem = {};
  const id = stringifyId(item.id);
  const type = stringifyText(item.type);
  const name = stringifyText(item.name);
  if (id) compact.id = id;
  if (type) compact.type = type;
  if (name) compact.name = name;
  return Object.keys(compact).length > 0 ? compact : undefined;
}

function actionFields(options?: EventOptions): Pick<EventPayload, "item" | "method" | "orderId"> {
  const item = compactItem(options?.item);
  const method = stringifyText(options?.method);
  const orderId = stringifyId(options?.orderId);
  return {
    ...(item ? { item } : {}),
    ...(method ? { method } : {}),
    ...(orderId ? { orderId } : {}),
  };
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
    return { track: () => {}, event: () => {} };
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
          ...(typeof options?.value === "number" && Number.isFinite(options.value)
            ? { value: options.value }
            : {}),
          ...actionFields(options),
          ts: new Date().toISOString(),
        },
        deps?.fetch,
      );
    },
    event(name: string, options?: EventOptions) {
      const trimmed = name?.trim();
      if (!trimmed) return;
      void sendEvent(
        config.apiUrl,
        config.publicKey,
        {
          type: "event",
          visitorId,
          name: trimmed,
          ...actionFields(options),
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
