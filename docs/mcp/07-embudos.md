# Punto 7: Embudos en el MCP

Plan corto del ítem 7 de [`MCP.md`](MCP.md).

## Qué parte de la historia cubre

El desarrollador, desde Cursor, puede definir un embudo de un objetivo app sin entrar al panel. El MCP lista, crea y edita las definiciones. La instrumentación del sitio la hace el agente que tiene el repo abierto.

## Alcance

- `mcp/src/tools/funnels.ts`: `list_funnels`, `create_funnel` y `update_funnel` sobre `GET`/`POST /v1/goals/:id/funnels` y `PUT /v1/goals/:id/funnels/:funnelId`.
- Tipos `Funnel` en `mcp/src/types.ts` y registro en `mcp/src/tools/register.ts`.
- `create_funnel` lee los embudos existentes antes de crear: mismos pasos y plazo reutiliza el existente (`created: false`); mismo nombre con otra definición responde un error que remite a `update_funnel`. No reactiva un embudo desactivado.
- `update_funnel` completa los campos omitidos con los valores actuales, porque el `PUT` los exige todos.
- `create_funnel` y `update_funnel` devuelven `stepExamples` e `install` para instrumentar cada paso. La compra usa `mt.track`.
- El `install` de `configure_site` remite a `create_funnel`.
- Documentación: `mcp/README.md` y la tarjeta «Crear un embudo» de `frontend/src/components/docs/McpSetupDoc.tsx`, con un prompt de ejemplo.
- Tests en `tests/mcp/funnels.test.ts` con `fetch` simulado.
- Test de `DocsPage` que muestra la tarjeta del embudo y el botón para copiar el prompt.

## Fuera de este punto

- Borrar embudos y consultar cifras (`/v1/stats`).
- Cambios en el backend, el SDK o el cálculo de embudos.
- Despliegue de la Lambda.

## Decisiones e invariantes que aplica

- El MCP habla solo con la API HTTP y se autentica con `x-mt-api-key`.
- Los errores HTTP de la API (mensaje y status, incluido el 409) se devuelven como error de la herramienta.
- El proceso del MCP no edita el repo del sitio. Quien instrumenta es el agente de Cursor, siguiendo `install`.
- Sin estadísticas en el MCP. Las cifras del embudo se ven en el reporte del objetivo.

## Comprobación

- Alta con plazo por defecto 7. Reutilización por mismos pasos y plazo. Embudo desactivado no se reactiva. Choque de nombre. Edición parcial. Embudo inexistente. Paso de 404 y 409. `purchase` con `mt.track`.
- `npm test -- tests/mcp tests/frontend/pages/docsPage.test.tsx`
- `npm run typecheck`
- `npm run build -w mcp`
- `npm run build -w frontend`
