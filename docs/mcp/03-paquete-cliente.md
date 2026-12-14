# 3. Paquete y cliente

## Qué parte de la historia cubre

El workspace `mcp/` arranca por stdio y habla con la API usando `METRICS_API_KEY`.

## Alcance

- Workspace `mcp/` en el monorepo (TypeScript, Node 22).
- Lectura de `METRICS_API_URL` y `METRICS_API_KEY`.
- Cliente HTTP con cabecera `x-mt-api-key`.
- Servidor MCP stdio vacío de herramientas (se registran en el punto 4).
- Script de build a `mcp/dist/index.js`.

## Fuera de este punto

- Herramientas de configuración.
- `configure_site`.
- README de registro.

## Decisiones e invariantes que aplica

- Una sola URL: `METRICS_API_URL`.
- Auth solo con `METRICS_API_KEY` (cabecera `x-mt-api-key`).
- El MCP no acepta `tenantId`.

## Comprobación

```bash
npm run typecheck -w mcp
npm run build -w mcp
```
