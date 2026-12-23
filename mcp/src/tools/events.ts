import type { MetricsApiClient } from "../client.js";
import type { Goal, ItemsResponse } from "../types.js";

export interface ExplainEventInput {
  name: string;
  conversion?: boolean;
  siteUrl?: string;
}

export interface ExplainEventResult {
  name: string;
  kind: "event" | "conversion";
  code: string;
  example: string;
  goal?: Pick<Goal, "id" | "name" | "type" | "url">;
  configured: boolean | null;
  install: string;
}

const SHARE_ITEM = {
  id: "arroz-1kg",
  type: "product",
  name: "Arroz 1 kg",
};

function jsString(value: string): string {
  return JSON.stringify(value);
}

function parseOrigin(siteUrl: string): string {
  const url = new URL(siteUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("siteUrl debe ser http:// o https://");
  }
  return url.origin;
}

function isPurchase(name: string): boolean {
  return name === "purchase";
}

function usesTrack(name: string, conversion?: boolean): boolean {
  return Boolean(conversion) || isPurchase(name);
}

export function buildEventCode(
  name: string,
  conversion?: boolean,
): { kind: "event" | "conversion"; code: string; example: string } {
  const quoted = jsString(name);
  if (isPurchase(name)) {
    const code = `window.mt?.track(${quoted}, { value, orderId, item })`;
    return {
      kind: "conversion",
      code,
      example:
        'window.mt?.track("purchase", { value: 24.5, orderId: "ord-1001", item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" } })',
    };
  }
  if (usesTrack(name, conversion)) {
    return {
      kind: "conversion",
      code: `window.mt?.track(${quoted}, { value })`,
      example: `window.mt?.track(${quoted}, { value: 1 })`,
    };
  }
  const code = `window.mt?.event(${quoted}, { item, method })`;
  const example =
    name === "share"
      ? `window.mt?.event("share", { item: { id: ${jsString(SHARE_ITEM.id)}, type: ${jsString(SHARE_ITEM.type)}, name: ${jsString(SHARE_ITEM.name)} }, method: "whatsapp" })`
      : `window.mt?.event(${quoted}, { item: { id: ${jsString(SHARE_ITEM.id)}, type: ${jsString(SHARE_ITEM.type)}, name: ${jsString(SHARE_ITEM.name)} } })`;
  return { kind: "event", code, example };
}

export function buildEventInstallText(input: {
  name: string;
  kind: "event" | "conversion";
  goalId?: string;
  configured: boolean | null;
}): string {
  const lines = [
    "El MCP no envía el evento. Hay que llamar al script, o a la API, desde el código del sitio.",
  ];
  if (input.configured === false) {
    lines.push(
      "Este sitio todavía no tiene un objetivo app. Llama primero a configure_site con su URL.",
    );
  }
  if (input.kind === "event") {
    lines.push(
      `Una acción se registra con window.mt?.event(${jsString(input.name)}, { item, method }) y no suma conversiones.`,
      "Para contar cuántas veces ocurre sobre cada producto o artículo, pasa item con id, type y name.",
      "method es opcional, por ejemplo el medio de compartir.",
    );
  } else if (isPurchase(input.name)) {
    lines.push(
      'La compra va solo con window.mt?.track("purchase", { value, orderId, item }). orderId evita contar dos veces la misma compra.',
    );
  } else {
    lines.push(
      `Una conversión se registra con window.mt?.track(${jsString(input.name)}, { value }).`,
    );
  }
  lines.push(
    "Nombres recomendados: view_item, add_to_cart, begin_checkout, purchase y share. También se admiten nombres propios, de hasta 100 caracteres.",
    "No se envían datos personales.",
    "Antes de añadir la llamada, comprueba que ese evento no se emite ya.",
    "El conteo se ve en el reporte del objetivo, en Eventos, por nombre y por elemento. No hace falta crear un embudo.",
  );
  if (input.goalId) {
    lines.push(
      `Una apk envía POST /v1/events con site igual a ${input.goalId}, type event o conversion, y la clave pública.`,
    );
  } else {
    lines.push(
      "Una apk envía POST /v1/events con site igual al id del objetivo app y la clave pública.",
    );
  }
  return lines.join(" ");
}

async function findAppGoal(
  client: MetricsApiClient,
  siteUrl: string,
): Promise<Goal | null> {
  const origin = parseOrigin(siteUrl);
  const goals = await client.request<ItemsResponse<Goal>>("/v1/goals");
  return (
    goals.items.find(
      (item) => item.type === "app" && item.url.replace(/\/+$/, "") === origin,
    ) ?? null
  );
}

export async function explainEvent(
  client: MetricsApiClient,
  input: ExplainEventInput,
): Promise<ExplainEventResult> {
  const name = input.name.trim();
  if (!name) {
    throw new Error("El nombre del evento es obligatorio");
  }
  if (name.length > 100) {
    throw new Error("El nombre no puede superar 100 caracteres");
  }

  const built = buildEventCode(name, input.conversion);
  let goal: Goal | null = null;
  let configured: boolean | null = null;
  if (input.siteUrl) {
    goal = await findAppGoal(client, input.siteUrl);
    configured = goal !== null;
  }

  return {
    name,
    kind: built.kind,
    code: built.code,
    example: built.example,
    goal: goal
      ? { id: goal.id, name: goal.name, type: goal.type, url: goal.url }
      : undefined,
    configured,
    install: buildEventInstallText({
      name,
      kind: built.kind,
      goalId: goal?.id,
      configured,
    }),
  };
}
