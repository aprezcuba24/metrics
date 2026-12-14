# 2. Clave de API en el frontend

## Qué parte de la historia cubre

En Configuración, el desarrollador crea una clave, copia el secreto una vez y puede revocarla.

## Alcance

- Tipos y servicio `services/api/apiKeys.ts`.
- Hook `useApiKeys`.
- Componente de tarjeta en `components/settings/`.
- Integración en `SettingsPage` (solo composición).
- Tests del hook.

## Fuera de este punto

- Paquete `mcp/`.
- Cambios de backend.

## Decisiones e invariantes que aplica

- El secreto se muestra una sola vez y no es la clave pública.
- La página es un envoltorio; la lógica vive en el hook.
- Crear y revocar usan el JWT de la sesión del panel.

## Comprobación

```bash
npm test -- tests/frontend/hooks
npm run typecheck -w frontend
```
