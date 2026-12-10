# Punto 6: Redirección de grupos

Plan corto del ítem 6 de [`METRICAS.md`](METRICAS.md).

## Parte de la historia que cubre

Permite que las personas que hacen clic en un enlace corto (`/r/{code}`) publicado en redes sociales lleguen al grupo de WhatsApp o Telegram mediante una redirección 302, registrando cada clic y separando las vistas previas de bots, sin guardar la IP.

## Alcance

- **Backend**:
  - Claves `linkEventsPk(tenantId, code)`, `clickSk(ts, id)` y `previewSk(ts, id)` en `backend/src/lib/keys.ts`.
  - Detección de bots de vista previa `isPreviewBot(userAgent)` en `backend/src/lib/bots.ts`.
  - Hash diario de visitante `dailyVisitorHash(ip, userAgent, salt, date)` en `backend/src/lib/visitor.ts`.
  - Tipo `LinkEvent` en `backend/src/types/event.ts`.
  - `getLinkByCode(code)` en `backend/src/repositories/links.ts` sobre `LINK#code / META`.
  - Repositorio `backend/src/repositories/events.ts` con `putLinkEvent(event)`.
  - Servicio `backend/src/services/redirect.ts` con `resolveRedirect(code, { ip, userAgent })`.
  - Ruta pública `GET /:code` en `backend/src/routes/redirect.ts`, montada en `/r` en `backend/src/app.ts` fuera del middleware `/v1/*`.
  - Evento `httpApi` `GET /r/{code}` sin autorizador en `backend/serverless.yml`, `TimeToLiveSpecification` (`expiresAt`) en `backend/resources/dynamodb.yml` y ajuste en `backend/scripts/create-local-table.ts`.
- **Tests**:
  - Unitarios en `tests/backend/lib/bots.test.ts`, `tests/backend/lib/visitor.test.ts`, `tests/backend/services/redirect.test.ts` y `tests/backend/routes/redirect.test.ts`.
  - Integración en `tests/integration/redirect.test.ts` contra DynamoDB Local y `serverless-offline`.

## Fuera de este punto

- Escritura de `VISITOR#hash` y contadores `STATS#...` (punto 8).
- Desglose por país (punto 10) y parseo de dispositivo/SO (punto 8).
- Ingesta `POST /v1/events` y `sdk-web` (punto 7).
- Dominio propio para enlaces cortos (para después).

## Decisiones e invariantes que aplica

- **La redirección responde siempre con 302, aunque falle el registro del clic**.
- **No se guarda la IP en claro** y visitante único como hash diario de `(IP, user-agent, sal del tenant)`.
- **Los enlaces de invitación de WhatsApp y Telegram no se modifican**.
- **La redirección y la ingesta escriben un solo evento; la agregación se hace de forma asíncrona**.
- **Las vistas previas de bots se separan de los clics** (`PREVIEW#ts#id`) y los eventos crudos llevan TTL de 90 días.
- **Enlace inactivo**: se redirige con 302 y se registra el clic marcado con `active: false`.
- **Código inexistente o de tipo `app`**: responde 404.
- **Claves solo en `lib/keys.ts`**, rutas finas en `main` (Hono) y acceso a DynamoDB solo en `repositories/`.

## Comprobación

- `npm run typecheck`
- `npm test`
- `npm run dev:db`, `npm run dev:api` y `npm run test:integration`
- `cd backend && npx serverless package --stage dev`
