# Punto 8: Eventos en el MCP

Plan corto del ítem 8 de [`MCP.md`](MCP.md).

## Qué parte de la historia cubre

El desarrollador, desde Cursor, puede pedir cómo registrar una acción del sitio, por ejemplo cuántas veces se comparte cada producto. El MCP no envía el evento. Devuelve el código y las instrucciones para que el agente que tiene el repo abierto lo inserte.

## Alcance

- `mcp/src/tools/events.ts`: herramienta `explain_event`. No llama a `POST /v1/events`.
- Entrada: `name`, `conversion?`, `siteUrl?`. Por defecto es una acción (`mt.event`). `conversion: true` o el nombre `purchase` usan `mt.track`. La compra incluye `orderId`.
- Si llega `siteUrl`, lee los objetivos y, si hay uno `app` con ese origen, incluye el `goal.id` para una apk. Si no hay objetivo, la respuesta dice que primero hay que llamar a `configure_site`. No crea el sitio.
- La respuesta incluye `code`, `example`, `install` y, cuando aplica, el objetivo.
- Registro en `mcp/src/tools/register.ts`. El `install` de `configure_site` remite a `explain_event`.
- Documentación: `mcp/README.md` y la tarjeta «Registrar un evento» de `frontend/src/components/docs/McpSetupDoc.tsx`, con un prompt de ejemplo sobre compartir un producto.
- Tests en `tests/mcp/events.test.ts` y en `tests/frontend/pages/docsPage.test.tsx`.

## Fuera de este punto

- Ingesta desde el MCP (`POST /v1/events`).
- Consultar cifras (`/v1/stats`).
- Cambios en el backend, el SDK o el panel de reportes.
- Despliegue de la Lambda.

## Decisiones e invariantes que aplica

- La clave de API no autoriza `/v1/events`. La ingesta sigue en el script o en la apk, con la clave pública.
- Dos llamadas, dos significados: `mt.event` registra una acción y no suma conversiones. `mt.track` registra una conversión. La compra va solo con `mt.track` y `orderId`.
- `item` lleva `id`, `type` y `name`. No se envían datos personales.
- El proceso del MCP no edita el repo del sitio. Quien instrumenta es el agente de Cursor, siguiendo `install`.
- Un evento cuenta en el reporte aunque no forme parte de ningún embudo.

## Comprobación

- `share` usa `mt.event` con `item`. `purchase` usa `mt.track` y `orderId` aunque no se pida conversión. `siteUrl` resuelve el objetivo o indica `configure_site`. La herramienta no hace `POST`.
- `npm test -- tests/mcp tests/frontend/pages/docsPage.test.tsx`
- `npm run typecheck`
- `npm run build -w mcp`
- `npm run build -w frontend`
