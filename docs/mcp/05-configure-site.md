# 5. configure_site

## Qué parte de la historia cubre

Alta de un sitio sin métricas: origen, objetivo app, snippet e `install`. Sin duplicar si ya existen. Canal y mensaje opcionales.

## Alcance

- Lógica `configureSite` (idempotente).
- Herramienta `configure_site` en el servidor MCP.
- Campos `created`, `snippet`, `trackExample`, `install`.

## Fuera de este punto

- Tests exhaustivos y README (punto 6).

## Decisiones e invariantes que aplica

- `configure_site` es la herramienta de alta.
- No inventa canal ni audiencia.
- El proceso del MCP no edita el repo del sitio.

## Comprobación

```bash
npm run build -w mcp
```
