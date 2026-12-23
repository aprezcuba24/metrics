# MCP de métricas

Servidor MCP publicado por HTTP en el mismo origen que el panel y la API. Cursor se conecta en remoto; no hace falta ejecutar un proceso local.

## Endpoint

- **URL**: `{PublicBaseUrl}/mcp` (en prod, `https://r.vendelo360.app/mcp`)
- **Auth**: cabecera `x-mt-api-key: mk_…` (clave creada en Configuración del panel)

## Registro en Cursor

1. Crea una clave de API en el panel (Configuración → Clave de API) y cópiala una sola vez.
2. En Cursor (`Settings → MCP` o `mcp.json`):

```json
{
  "mcpServers": {
    "metrics": {
      "url": "https://r.vendelo360.app/mcp",
      "headers": {
        "x-mt-api-key": "mk_…"
      }
    }
  }
}
```

En `dev`, usa la URL pública de CloudFront de ese stage. En local, `http://localhost:3000/mcp` con una clave del panel local.

## Uso típico

En el repo de un sitio **sin** métricas:

> Configura las métricas de este sitio. La URL es https://tienda.ejemplo.com. Publícalo en Instagram (audiencia 12000) con el mensaje «Rebajas de diciembre» y dame el enlace y el script.

El agente llama a `configure_site`, recibe el snippet y el campo `install`, e inserta el script en el HTML del proyecto.

## Herramientas

- `configure_site` — alta idempotente del sitio.
- `get_settings` / `set_allowed_origins`
- `list_channels` / `create_channel` / `update_channel` / `delete_channel`
- `list_goals` / `create_goal` / `update_goal` / `delete_goal`
- `list_messages` / `get_message` / `create_message` / `update_message` / `delete_message`
- `list_message_links`
- `explain_event` — cómo registrar una acción o una conversión en el código. No envía el evento.
- `list_funnels` / `create_funnel` / `update_funnel`

La clave de API no puede crear ni revocar otras claves: eso solo se hace en el panel con la sesión JWT. Tampoco envía eventos: la ingesta la hace el script o la apk con la clave pública.

## Registrar un evento

Un evento no se da de alta en el panel. Se envía desde el código cuando ocurre la acción. `mt.event` registra una acción y no suma conversiones. `mt.track` registra una conversión. La compra va solo con `mt.track` y `orderId`. Para contar cuántas veces ocurre algo sobre cada producto, el evento lleva `item` con `id`, `type` y `name`. No se envían datos personales. El conteo se ve en el reporte del objetivo, en Eventos, por nombre y por elemento. No hace falta crear un embudo.

El sitio tiene que tener el script. Si aún no tiene métricas, `configure_site` lo deja listo.

Pasos:

1. `explain_event` con el nombre, por ejemplo `share`. Si el sitio ya existe, pasa también `siteUrl` para incluir el `goal.id` de una apk. Si no hay objetivo, la respuesta pide `configure_site`.
2. El agente que tiene el repo abierto pone el `example` donde ya ocurre la acción, con los datos reales del producto, y no duplica la llamada si el evento ya se envía.
3. Una apk envía `POST /v1/events` con `site` igual al id del objetivo y la clave pública.

Prompt de ejemplo:

> Quiero contar cuántas veces se comparte cada producto de este sitio. El evento se llama share e incluye el id, el tipo y el nombre del producto, y el medio si se conoce, por ejemplo whatsapp. Si el sitio aún no tiene métricas, configúralo primero. Revisa el código, añade la llamada donde ya se comparte un producto, sin duplicar si el evento ya se envía, y dime en qué archivo quedó.

## Crear un embudo

Un embudo es una secuencia de nombres de evento de un objetivo `app`. Solo el primer paso abre un recorrido. Llegar a un paso posterior da por superados los anteriores. De 2 a 8 pasos, sin repetir. Plazo de 1, 7 o 30 días (7 por defecto). Máximo 5 por objetivo, contando la plantilla de venta (`view_item`, `add_to_cart`, `begin_checkout`, `purchase`) y los desactivados. No hay borrado: se desactiva con `update_funnel`.

El sitio tiene que estar dado de alta (origen, objetivo `app` y script, o el `site` de una apk). Si no lo está, `configure_site` lo deja listo y devuelve el `goal.id`.

Pasos:

1. `list_goals` y localiza el objetivo `app` de ese sitio. Si no existe, `configure_site`.
2. `list_funnels` con ese `goalId`.
3. `create_funnel` con el nombre, los pasos y, si hace falta, el plazo. Si ya hay uno con los mismos pasos y el mismo plazo, la herramienta lo reutiliza y no lo reactiva si está apagado. Si el nombre ya existe con otra definición, usa `update_funnel`.
4. Con `stepExamples` e `install` de la respuesta, el agente que tiene el repo abierto añade cada evento que falte, con el nombre exacto, sin duplicar los que ya se emiten. Las acciones van con `mt.event`. Las conversiones, con `mt.track`. `purchase` va solo con `mt.track` y `orderId`.
5. El resultado se ve en el reporte del objetivo, en el panel. Los eventos anteriores al cambio no se recalculan.

Prompt de ejemplo:

> Crea un embudo llamado «Registro» para el sitio https://tienda.ejemplo.com con estos pasos: ver la página de registro (`view_signup`), empezar el formulario (`start_signup`) y completar el alta (`signup`). Plazo de 7 días. Si el sitio aún no tiene métricas, configúralo primero. Después revisa el código, añade los eventos que falten con esos nombres exactos sin duplicar los que ya existan, y dime en qué archivo quedó cada paso.

## Desarrollo

El handler vive en `src/http.ts` (`handleMcpHttp`) y la Lambda `main` lo monta en `/mcp`. Las herramientas llaman a `/v1` con la misma clave vía `LINK_BASE_URL`.
