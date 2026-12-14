# MCP de métricas

Servidor MCP local (stdio) para configurar métricas de un sitio desde Cursor: orígenes, objetivos, canales, mensajes y el snippet de `mt.js`.

## Requisitos

1. API en marcha (`dev`, `prod` o `local`).
2. Una **clave de API** creada en el panel (Configuración → Clave de API). Se muestra una sola vez.
3. Node 22+.

## Build

Desde la raíz del monorepo:

```bash
npm install
npm run build -w mcp
```

El binario queda en `mcp/dist/index.js`.

## Registro en Cursor

En tu `mcp.json` (o ajustes de MCP de Cursor):

```json
{
  "mcpServers": {
    "metrics": {
      "command": "node",
      "args": ["/ABS/PATH/TO/METRICS/app/mcp/dist/index.js"],
      "env": {
        "METRICS_API_URL": "https://r.vendelo360.app",
        "METRICS_API_KEY": "mk_…"
      }
    }
  }
}
```

Variables:

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `METRICS_API_URL` | sí | URL pública del stage (panel, API y `mt.js`). |
| `METRICS_API_KEY` | sí | Clave secreta `mk_…` del panel. |

Para API local: `METRICS_API_URL=http://localhost:3000` y una clave creada en el panel local.

## Uso típico

En el repo de un sitio **sin** métricas:

> Configura las métricas de este sitio. La URL es https://tienda.ejemplo.com. Publícalo en Instagram (audiencia 12000) con el mensaje «Rebajas de diciembre» y dame el enlace y el script.

El agente llama a `configure_site`, recibe el snippet y el campo `install`, e inserta el script en el HTML del proyecto. Una segunda llamada no duplica origen, objetivo, canal ni mensaje.

## Herramientas

- `configure_site` — alta idempotente del sitio.
- `get_settings` / `set_allowed_origins`
- `list_channels` / `create_channel` / `update_channel` / `delete_channel`
- `list_goals` / `create_goal` / `update_goal` / `delete_goal`
- `list_messages` / `get_message` / `create_message` / `update_message` / `delete_message`
- `list_message_links`

La clave de API no puede crear ni revocar otras claves: eso solo se hace en el panel con la sesión JWT.
