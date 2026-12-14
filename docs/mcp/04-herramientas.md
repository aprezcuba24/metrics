# 4. Herramientas de configuración

## Qué parte de la historia cubre

El agente puede leer y escribir settings, canales, objetivos, mensajes y enlaces vía MCP.

## Alcance

- Registrar herramientas CRUD/listado sobre la API existente.
- Propagar errores HTTP (incluido 409) como error de la herramienta.
- Helpers de respuesta JSON en texto.

## Fuera de este punto

- `configure_site`.
- Tests y README.

## Decisiones e invariantes que aplica

- Cliente solo con `x-mt-api-key`.
- Nombres estables de herramientas del plan general.
- Sin estadísticas (`/v1/stats`).

## Comprobación

```bash
npm run typecheck -w mcp
npm run build -w mcp
```
