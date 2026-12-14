# 6. Pruebas y registro

## Qué parte de la historia cubre

Tests del cliente y de `configure_site`, más el README para registrar el MCP en Cursor.

## Alcance

- Tests en `tests/mcp/` con `fetch` simulado.
- `mcp/README.md` con bloque de `mcp.json`.
- Incluir tests en la suite root de vitest.

## Fuera de este punto

- Despliegue remoto del MCP.

## Decisiones e invariantes que aplica

- Cabecera `x-mt-api-key`.
- Alta sin origen/objetivo (`created` e `install`).
- Sin secretos en el repo.

## Comprobación

```bash
npm test -- tests/mcp
npm run build -w mcp
```
