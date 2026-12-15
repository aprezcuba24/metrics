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

La clave de API no puede crear ni revocar otras claves: eso solo se hace en el panel con la sesión JWT.

## Desarrollo

El handler vive en `src/http.ts` (`handleMcpHttp`) y la Lambda `main` lo monta en `/mcp`. Las herramientas llaman a `/v1` con la misma clave vía `LINK_BASE_URL`.
