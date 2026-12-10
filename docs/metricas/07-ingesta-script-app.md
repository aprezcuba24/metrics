# Punto 7: Ingesta y script de la app

Plan corto del ítem 7 de [`METRICAS.md`](METRICAS.md).

## Parte de la historia que cubre

Permite medir las visitas y conversiones dentro de la app (web y móvil) cuando las personas llegan desde un enlace con `?mt=<code>`, validando la clave pública del tenant y los orígenes permitidos, atribuyendo conversiones por `visitorId` (último toque), ofreciendo el script `sdk-web` (`mt.js`) y documentando el contrato HTTP para móvil.

## Alcance

- **Plan general (`METRICAS.md`)**:
  - Añadir `PUBKEY#pk / META` al modelo de datos, actualizar el invariante de claves de partición y registrar las decisiones cerradas de este punto.
- **Backend**:
  - Claves `publicKeyLookupPk`, `visitSk`, `conversionSk` y `attributionSk` en `backend/src/lib/keys.ts`.
  - `putTenant` transaccional con `PUBKEY#pk / META`, `getTenantIdByPublicKey(pk)` y `updateAllowedOrigins(tenantId, origins)` en `backend/src/repositories/tenants.ts`.
  - `PUT /v1/settings` con validación `updateSettingsSchema` (`allowedOrigins`) en `backend/src/services/tenants.ts` y `backend/src/routes/settings.ts`.
  - Tipos y esquema `ingestEventSchema` en `backend/src/types/event.ts` (`visit` y `conversion`), helper compartido de TTL de eventos.
  - `putVisitWithAttribution`, `getAttribution` y `putConversion` en `backend/src/repositories/events.ts`.
  - Servicio `backend/src/services/events.ts` (`ingestEvent`) y ruta pública `POST /v1/events` en `backend/src/routes/events.ts`, montada en `backend/src/app.ts` sin pasar por el middleware JWT de `/v1/*`.
  - Ruta pública `POST /v1/events` sin autorizador, CORS con `x-mt-key` y throttling en `backend/serverless.yml`.
- **SDK web (`sdk-web/`)**:
  - `sdk-web/src/config.ts`, `sdk-web/src/visitor.ts`, `sdk-web/src/transport.ts` y `sdk-web/src/index.ts` (visita automática deduplicada por `code` en `sessionStorage` y `window.mt.track(name, { value })`).
- **Frontend**:
  - `updateSettings` en `frontend/src/services/api/settings.ts`, `saveAllowedOrigins` en `frontend/src/hooks/useSettings.ts`, componente `frontend/src/components/settings/AllowedOriginsForm.tsx` integrado en `frontend/src/pages/HomePage.tsx`.
- **Documentación**:
  - Contrato HTTP y ejemplos de Kotlin y Swift en `docs/metricas/contrato-eventos.md`.
- **Tests**:
  - Unitarios en `tests/backend/services/events.test.ts`, `tests/backend/routes/events.test.ts`, `tests/backend/services/tenants.test.ts`, `tests/backend/routes/settings.test.ts`, `tests/sdk-web/*.test.ts` y `tests/frontend/hooks/useSettings.test.tsx`.
  - Integración en `tests/integration/events.test.ts`.

## Fuera de este punto

- Escritura de `VISITOR#hash`, contadores `STATS#...` y agregación por Streams (punto 8).
- Panel de métricas (punto 9).
- Alojamiento de `mt.js` en S3 y CloudFront (punto 10).
- SDK nativo para Android e iOS.

## Decisiones e invariantes que aplica

- **En la ingesta, el `tenantId` sale siempre de la clave pública** (`PUBKEY#pk / META`), nunca del cuerpo de la petición.
- **Un evento solo se acepta si su `code` pertenece al tenant de la clave pública** y es de tipo `app` (si no, 404).
- **Comprobación de `Origin`**: si la petición trae `Origin`, debe estar en `allowedOrigins` (si no, 403); sin `Origin` (móvil) se acepta.
- **Atribución por `visitorId` con último toque**: la visita escribe `VISIT#` y `ATTR#visitorId` en una transacción; la conversión lee `ATTR#visitorId` y se guarda como `CONV#` (sin atribución se descarta con 202).
- **TTL de 90 días** en eventos crudos; la agregación queda asíncrona.
- **Claves solo en `lib/keys.ts`**, rutas finas en `main` (Hono) y acceso a DynamoDB solo en `repositories/`.

## Comprobación

- `npm run typecheck`
- `npm test`
- `npm run build -w sdk-web`
- `npm run dev:db`, `npm run dev:api` y `npm run test:integration`
- `cd backend && npx serverless package --stage dev`
