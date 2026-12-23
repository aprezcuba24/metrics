import type { MetricsApiClient } from "../client.js";
import type {
  Channel,
  ChannelNetwork,
  Goal,
  ItemsResponse,
  LinkView,
  Message,
  TenantSettings,
} from "../types.js";

export interface ConfigureSiteChannelInput {
  name: string;
  network: ChannelNetwork;
  audienceSize: number;
}

export interface ConfigureSiteMessageInput {
  title: string;
  text: string;
  publishedAt?: string | null;
}

export interface ConfigureSiteInput {
  siteUrl: string;
  name?: string;
  origin?: string;
  channel?: ConfigureSiteChannelInput | { channelId: string };
  message?: ConfigureSiteMessageInput;
}

export interface ConfigureSiteResult {
  publicKey: string;
  allowedOrigins: string[];
  goal: Pick<Goal, "id" | "name" | "type" | "url">;
  channel?: Pick<Channel, "id" | "name" | "network">;
  message?: Pick<Message, "id" | "title">;
  links?: LinkView[];
  created: {
    origin: boolean;
    goal: boolean;
    channel: boolean;
    message: boolean;
  };
  snippet: string;
  trackExample: string;
  eventExample: string;
  install: string;
}

function parseSite(siteUrl: string): { origin: string; host: string; href: string } {
  const url = new URL(siteUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("siteUrl debe ser http:// o https://");
  }
  return { origin: url.origin, host: url.host, href: url.href };
}

export function buildSnippet(apiUrl: string, publicKey: string): string {
  const baseUrl = apiUrl.replace(/\/+$/, "");
  return [
    "<script",
    `  src="${baseUrl}/mt.js"`,
    `  data-key="${publicKey}"`,
    `  data-api="${baseUrl}"`,
    "  defer",
    "></script>",
  ].join("\n");
}

export function buildInstallText(): string {
  return [
    "El sitio no tiene el script. Añádelo en el HTML raíz, dentro de <head>, para que cargue en todas las páginas.",
    "La visita se registra sola si la URL trae ?mt=.",
    'En el alta, llama a window.mt?.track("signup", { value: 1 }).',
    "Una acción del sitio, como ver, añadir al carrito o compartir un producto o un artículo, se registra con mt.event y no suma conversiones.",
    "Nombres recomendados: view_item, add_to_cart, begin_checkout, purchase y share. También se admiten nombres propios.",
    'La compra va solo con mt.track("purchase", { value, orderId, item }). orderId evita contar dos veces la misma compra.',
    "item lleva id, type y name del producto o del artículo. No se envían datos personales.",
    "Una apk no usa el script: envía POST /v1/events con site igual al goal.id de esta respuesta.",
    "Si el repo ya incluye este data-key, no insertes otro script.",
    "Para registrar una acción concreta, como compartir un producto, llama a explain_event con el nombre del evento.",
    "Para medir una secuencia de eventos, lista los embudos con list_funnels y crea uno con create_funnel usando el goal.id de esta respuesta.",
  ].join(" ");
}

function hasChannelId(
  channel: ConfigureSiteInput["channel"],
): channel is { channelId: string } {
  return !!channel && "channelId" in channel;
}

export async function configureSite(
  client: MetricsApiClient,
  input: ConfigureSiteInput,
): Promise<ConfigureSiteResult> {
  if (input.message && !input.channel) {
    throw new Error("message exige channel o channelId");
  }

  const site = parseSite(input.siteUrl);
  const origin = (input.origin?.trim() || site.origin).replace(/\/+$/, "");
  const goalName = input.name?.trim() || site.host;

  const settings = await client.request<TenantSettings>("/v1/settings");
  const created = {
    origin: false,
    goal: false,
    channel: false,
    message: false,
  };

  let allowedOrigins = settings.allowedOrigins;
  if (!allowedOrigins.includes(origin)) {
    allowedOrigins = Array.from(new Set([...allowedOrigins, origin]));
    const updated = await client.request<TenantSettings>("/v1/settings", {
      method: "PUT",
      body: JSON.stringify({ allowedOrigins }),
    });
    allowedOrigins = updated.allowedOrigins;
    created.origin = true;
  }

  const goals = await client.request<ItemsResponse<Goal>>("/v1/goals");
  let goal =
    goals.items.find(
      (item) => item.type === "app" && item.url.replace(/\/+$/, "") === origin,
    ) ?? null;
  if (!goal) {
    goal = await client.request<Goal>("/v1/goals", {
      method: "POST",
      body: JSON.stringify({
        name: goalName,
        type: "app",
        url: origin,
      }),
    });
    created.goal = true;
  }

  let channel: Channel | undefined;
  if (input.channel) {
    if (hasChannelId(input.channel)) {
      channel = await client.request<Channel>(
        `/v1/channels/${input.channel.channelId}`,
      );
    } else {
      const payload = input.channel;
      const channels = await client.request<ItemsResponse<Channel>>(
        "/v1/channels",
      );
      channel =
        channels.items.find(
          (item) =>
            item.name === payload.name && item.network === payload.network,
        ) ?? undefined;
      if (!channel) {
        channel = await client.request<Channel>("/v1/channels", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        created.channel = true;
      }
    }
  }

  let message: Message | undefined;
  let links: LinkView[] | undefined;
  if (input.message && channel) {
    const messages = await client.request<ItemsResponse<Message>>(
      "/v1/messages",
    );
    const existing = messages.items.find(
      (item) =>
        item.title === input.message!.title &&
        item.goalIds.includes(goal!.id),
    );

    if (existing) {
      const channelIds = Array.from(
        new Set([...existing.channelIds, channel.id]),
      );
      const needsUpdate =
        channelIds.length !== existing.channelIds.length ||
        existing.text !== input.message.text ||
        (input.message.publishedAt !== undefined &&
          existing.publishedAt !== (input.message.publishedAt ?? null));

      message = needsUpdate
        ? await client.request<Message>(`/v1/messages/${existing.id}`, {
            method: "PUT",
            body: JSON.stringify({
              title: existing.title,
              text: input.message.text,
              publishedAt:
                input.message.publishedAt !== undefined
                  ? input.message.publishedAt
                  : existing.publishedAt,
              channelIds,
              goalIds: existing.goalIds,
            }),
          })
        : existing;
    } else {
      message = await client.request<Message>("/v1/messages", {
        method: "POST",
        body: JSON.stringify({
          title: input.message.title,
          text: input.message.text,
          publishedAt: input.message.publishedAt ?? null,
          channelIds: [channel.id],
          goalIds: [goal.id],
        }),
      });
      created.message = true;
    }

    const linkResponse = await client.request<ItemsResponse<LinkView>>(
      `/v1/messages/${message.id}/links`,
    );
    links = linkResponse.items;
  }

  const snippet = buildSnippet(client.apiUrl, settings.publicKey);
  const trackExample = 'window.mt?.track("signup", { value: 1 })';
  const eventExample =
    'window.mt?.event("share", { item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" }, method: "whatsapp" })';

  return {
    publicKey: settings.publicKey,
    allowedOrigins,
    goal: {
      id: goal.id,
      name: goal.name,
      type: goal.type,
      url: goal.url,
    },
    channel: channel
      ? { id: channel.id, name: channel.name, network: channel.network }
      : undefined,
    message: message ? { id: message.id, title: message.title } : undefined,
    links,
    created,
    snippet,
    trackExample,
    eventExample,
    install: buildInstallText(),
  };
}
