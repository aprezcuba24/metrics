import { z } from "zod";
import type { MetricsApiClient } from "../client.js";
import type {
  Channel,
  Goal,
  ItemsResponse,
  LinkView,
  Message,
  TenantSettings,
} from "../types.js";
import { configureSite } from "./configureSite.js";
import { errorResult, jsonResult } from "./helpers.js";

/** Evita la inferencia profunda de generics del SDK MCP, que cuelga a tsc. */
type ToolServer = {
  tool: (
    name: string,
    description: string,
    schemaOrCb: unknown,
    cb?: unknown,
  ) => unknown;
};

const channelNetwork = z.enum([
  "facebook",
  "instagram",
  "x",
  "whatsapp",
  "telegram",
  "other",
]);

const goalType = z.enum(["whatsapp_group", "telegram", "app"]);

export function registerConfigTools(
  server: ToolServer,
  client: MetricsApiClient,
): void {
  server.tool("get_settings", "Lee la configuración del tenant (clave pública y orígenes).", async () => {
    try {
      return jsonResult(await client.request<TenantSettings>("/v1/settings"));
    } catch (err) {
      return errorResult(err);
    }
  });

  server.tool(
    "set_allowed_origins",
    "Sustituye la lista completa de orígenes permitidos del tenant.",
    { allowedOrigins: z.array(z.string().url()).max(50) },
    async ({ allowedOrigins }: { allowedOrigins: string[] }) => {
      try {
        return jsonResult(
          await client.request<TenantSettings>("/v1/settings", {
            method: "PUT",
            body: JSON.stringify({ allowedOrigins }),
          }),
        );
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool("list_channels", "Lista los canales de publicación del tenant.", async () => {
    try {
      return jsonResult(
        await client.request<ItemsResponse<Channel>>("/v1/channels"),
      );
    } catch (err) {
      return errorResult(err);
    }
  });

  server.tool(
    "create_channel",
    "Crea un canal de publicación.",
    {
      name: z.string().min(1),
      network: channelNetwork,
      audienceSize: z.number().int().min(0),
    },
    async (input: {
      name: string;
      network: z.infer<typeof channelNetwork>;
      audienceSize: number;
    }) => {
      try {
        return jsonResult(
          await client.request<Channel>("/v1/channels", {
            method: "POST",
            body: JSON.stringify(input),
          }),
        );
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    "update_channel",
    "Actualiza un canal de publicación.",
    {
      id: z.string().min(1),
      name: z.string().min(1),
      network: channelNetwork,
      audienceSize: z.number().int().min(0),
    },
    async ({
      id,
      ...input
    }: {
      id: string;
      name: string;
      network: z.infer<typeof channelNetwork>;
      audienceSize: number;
    }) => {
      try {
        return jsonResult(
          await client.request<Channel>(`/v1/channels/${id}`, {
            method: "PUT",
            body: JSON.stringify(input),
          }),
        );
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    "delete_channel",
    "Borra un canal. Responde 409 si algún mensaje lo referencia.",
    { id: z.string().min(1) },
    async ({ id }: { id: string }) => {
      try {
        await client.request<void>(`/v1/channels/${id}`, { method: "DELETE" });
        return jsonResult({ deleted: true, id });
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool("list_goals", "Lista los objetivos del tenant.", async () => {
    try {
      return jsonResult(await client.request<ItemsResponse<Goal>>("/v1/goals"));
    } catch (err) {
      return errorResult(err);
    }
  });

  server.tool(
    "create_goal",
    "Crea un objetivo (whatsapp_group, telegram o app).",
    {
      name: z.string().min(1),
      type: goalType,
      url: z.string().url(),
    },
    async (input: {
      name: string;
      type: z.infer<typeof goalType>;
      url: string;
    }) => {
      try {
        return jsonResult(
          await client.request<Goal>("/v1/goals", {
            method: "POST",
            body: JSON.stringify(input),
          }),
        );
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    "update_goal",
    "Actualiza un objetivo. Cambiar el type en uso responde 409.",
    {
      id: z.string().min(1),
      name: z.string().min(1),
      type: goalType,
      url: z.string().url(),
    },
    async ({
      id,
      ...input
    }: {
      id: string;
      name: string;
      type: z.infer<typeof goalType>;
      url: string;
    }) => {
      try {
        return jsonResult(
          await client.request<Goal>(`/v1/goals/${id}`, {
            method: "PUT",
            body: JSON.stringify(input),
          }),
        );
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    "delete_goal",
    "Borra un objetivo. Responde 409 si algún mensaje lo referencia.",
    { id: z.string().min(1) },
    async ({ id }: { id: string }) => {
      try {
        await client.request<void>(`/v1/goals/${id}`, { method: "DELETE" });
        return jsonResult({ deleted: true, id });
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool("list_messages", "Lista los mensajes del tenant.", async () => {
    try {
      return jsonResult(
        await client.request<ItemsResponse<Message>>("/v1/messages"),
      );
    } catch (err) {
      return errorResult(err);
    }
  });

  server.tool(
    "get_message",
    "Obtiene un mensaje por id.",
    { id: z.string().min(1) },
    async ({ id }: { id: string }) => {
      try {
        return jsonResult(await client.request<Message>(`/v1/messages/${id}`));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    "create_message",
    "Crea un mensaje con canales y objetivos; genera enlaces automáticamente.",
    {
      title: z.string().min(1),
      text: z.string().min(1),
      publishedAt: z.string().optional().nullable(),
      channelIds: z.array(z.string().min(1)).min(1),
      goalIds: z.array(z.string().min(1)).min(1),
    },
    async (input: {
      title: string;
      text: string;
      publishedAt?: string | null;
      channelIds: string[];
      goalIds: string[];
    }) => {
      try {
        return jsonResult(
          await client.request<Message>("/v1/messages", {
            method: "POST",
            body: JSON.stringify(input),
          }),
        );
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    "update_message",
    "Actualiza un mensaje y resincroniza sus enlaces.",
    {
      id: z.string().min(1),
      title: z.string().min(1),
      text: z.string().min(1),
      publishedAt: z.string().optional().nullable(),
      channelIds: z.array(z.string().min(1)).min(1),
      goalIds: z.array(z.string().min(1)).min(1),
    },
    async ({
      id,
      ...input
    }: {
      id: string;
      title: string;
      text: string;
      publishedAt?: string | null;
      channelIds: string[];
      goalIds: string[];
    }) => {
      try {
        return jsonResult(
          await client.request<Message>(`/v1/messages/${id}`, {
            method: "PUT",
            body: JSON.stringify(input),
          }),
        );
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    "delete_message",
    "Borra un mensaje. Responde 409 si tiene enlaces generados.",
    { id: z.string().min(1) },
    async ({ id }: { id: string }) => {
      try {
        await client.request<void>(`/v1/messages/${id}`, { method: "DELETE" });
        return jsonResult({ deleted: true, id });
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    "list_message_links",
    "Lista los enlaces de un mensaje (cortos o ?mt=).",
    { messageId: z.string().min(1) },
    async ({ messageId }: { messageId: string }) => {
      try {
        return jsonResult(
          await client.request<ItemsResponse<LinkView>>(
            `/v1/messages/${messageId}/links`,
          ),
        );
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    "configure_site",
    "Configura métricas en un sitio que todavía no las tiene (origen, objetivo app y snippet). Si ya existen, no duplica. Opcionalmente crea canal, mensaje y enlaces ?mt=.",
    {
      siteUrl: z.string().url(),
      name: z.string().optional(),
      origin: z.string().url().optional(),
      channel: z
        .object({
          name: z.string().min(1),
          network: channelNetwork,
          audienceSize: z.number().int().min(0),
        })
        .or(z.object({ channelId: z.string().min(1) }))
        .optional(),
      message: z
        .object({
          title: z.string().min(1),
          text: z.string().min(1),
          publishedAt: z.string().optional().nullable(),
        })
        .optional(),
    },
    async (input: {
      siteUrl: string;
      name?: string;
      origin?: string;
      channel?:
        | {
            name: string;
            network: z.infer<typeof channelNetwork>;
            audienceSize: number;
          }
        | { channelId: string };
      message?: {
        title: string;
        text: string;
        publishedAt?: string | null;
      };
    }) => {
      try {
        return jsonResult(await configureSite(client, input));
      } catch (err) {
        return errorResult(err);
      }
    },
  );
}
