export interface EventItem {
  id?: string;
  type?: string;
  name?: string;
}

export interface EventPayload {
  type: "visit" | "conversion" | "entry" | "event";
  code?: string;
  path?: string;
  viaMessage?: boolean;
  referrer?: string;
  visitorId: string;
  name?: string;
  value?: number;
  item?: EventItem;
  method?: string;
  orderId?: string;
  ts: string;
}

export async function sendEvent(
  apiUrl: string,
  publicKey: string,
  payload: EventPayload,
  fetchFn: typeof fetch = fetch,
): Promise<void> {
  try {
    await fetchFn(`${apiUrl}/v1/events`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-mt-key": publicKey,
      },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch {
    // Nunca propagar errores a la app anfitriona.
  }
}
