# Punto 8: Agregación

Plan corto del ítem 8 de [`METRICAS.md`](METRICAS.md).

## Parte de la historia que cubre

Convierte de forma asíncrona e idempotente cada evento crudo (`CLICK#`, `PREVIEW#`, `VISIT#`, `CONV#`) en contadores totales y por hora (`STATS#TOTAL` y `STATS#H#yyyy-mm-ddThh`) y en visitantes únicos (`VISITOR#`), listos para que el panel de métricas los consulte en el punto 9.

## Alcance

- **Infraestructura**:
  - Activar `StreamSpecification: NEW_IMAGE` en `backend/resources/dynamodb.yml`.
  - Registrar la Lambda `aggregate` en `backend/serverless.yml` conectada al Stream de `MetricsTable` con `filterPatterns` (`eventName: INSERT` y `SK` con prefijo `CLICK#`, `PREVIEW#`, `VISIT#` o `CONV#`), `functionResponseType: ReportBatchItemFailures`, `bisectBatchOnFunctionError: true` y reintentos acotados.
- **Backend**:
  - Claves `VISITOR_PREFIX`, `STATS_PREFIX`, `STATS_TOTAL_SK`, `visitorSk`, `statsTotalSk` y `statsHourSk` en `backend/src/lib/keys.ts`.
  - Tipos `AggregatableEvent` y `StatsIncrement` en `backend/src/types/stats.ts`.
  - Repositorio `backend/src/repositories/stats.ts` con `TransactWrite` idempotente (marca `aggregatedAt` en el evento crudo, `Put` condicional de `VISITOR#` con TTL de 90 días y `Update ADD` en `STATS#TOTAL` y `STATS#H#...`).
  - Servicio `backend/src/services/aggregate.ts` (construcción pura del incremento, extracción de la hora y reintento sin `VISITOR#` si el visitante ya existía).
  - Handler `backend/src/handlers/aggregate.ts` que hace `unmarshall` de `NewImage`, procesa cada registro y devuelve `batchItemFailures`.
- **Entorno local**:
  - Soportar `StreamSpecification` en `backend/scripts/create-local-table.ts` (al crear la tabla y mediante `UpdateTable` si ya existía sin Stream).
  - Script `backend/scripts/local-streams.ts` que lee el Stream de DynamoDB Local con `@aws-sdk/client-dynamodb-streams` e invoca el mismo `handlers/aggregate.handler`.
  - Script `dev:streams` en el `package.json` raíz, incluido en `npm run dev`.
- **Tests**:
  - Unitarios en `tests/backend/services/aggregate.test.ts` y `tests/backend/handlers/aggregate.test.ts`.
  - Integración en `tests/integration/aggregate.test.ts` contra DynamoDB Local, incluyendo reintento del mismo evento para validar la idempotencia.
- **Plan general (`METRICAS.md`)**:
  - Añadir a «Decisiones cerradas» la idempotencia por marca `aggregatedAt`, el filtro de Stream, el TTL de 90 días en `VISITOR#` y el lector de Streams local propio.

## Fuera de este punto

- Agregados por mensaje, canal u objetivo (se calculan al leer en el punto 9).
- Desglose por dispositivo, sistema operativo o país.
- Endpoints `/v1/stats/...` y vistas del panel de métricas (punto 9).
- Despliegue a `dev` y `prod` (punto 10).

## Decisiones e invariantes que aplica

- **Los contadores solo los escribe el agregador**; los eventos crudos los escriben la redirección y la ingesta.
- **Agregación con DynamoDB Streams**: la captura queda rápida y los contadores se calculan en un único sitio.
- **Visitantes únicos**: `visitorHash` (hash diario) en grupos y `visitorId` en la app, mediante escritura condicional en `TENANT#t#LINK#code / VISITOR#id`.
- **Claves solo en `lib/keys.ts`**, acceso a DynamoDB solo en `repositories/` y funciones cortas de una sola responsabilidad.

## Comprobación

- `npm run typecheck`
- `npm test`
- `npm run dev:db`, `npm run dev:api` y `npm run test:integration`
- `cd backend && npx serverless package --stage dev`
