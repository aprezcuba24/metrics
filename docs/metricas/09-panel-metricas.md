# Punto 9: Panel de métricas

Plan corto del ítem 9 de [`METRICAS.md`](METRICAS.md).

## Parte de la historia que cubre

El usuario ve, por mensaje, los clics, las visitas, los visitantes únicos, el CTR, las conversiones y la curva por hora de las primeras 48 horas. También ve comparativas por canal, por objetivo, por día de la semana y por hora de publicación, y el desglose por dispositivo, SO y país.

## Alcance

- **Desglose (captura y agregación)**:
  - `backend/src/lib/userAgent.ts`: parser puro sin dependencias que devuelve `device` (`mobile | tablet | desktop | unknown`) y `os` (`android | ios | windows | macos | linux | other`).
  - `backend/src/lib/country.ts`: lee `cloudfront-viewer-country` y devuelve ISO-2 o `unknown`. Se usa en `backend/src/routes/redirect.ts` y `backend/src/routes/events.ts`, guardando `country` en los eventos crudos (`backend/src/types/event.ts`).
  - `backend/src/lib/keys.ts`: `STATS_DIM_PREFIX = "STATS#D#"` y `statsDimSk(dim, value)`.
  - `backend/src/types/stats.ts`: añadir `userAgent?` y `country?` a `AggregatableEvent` y `dimensions` (`device`, `os`, `country`) a `StatsIncrement`.
  - `backend/src/services/aggregate.ts` y `backend/src/repositories/stats.ts`: añadir 3 `Update ADD` (`STATS#D#device#...`, `STATS#D#os#...`, `STATS#D#country#...`) a la misma `TransactWrite` (excluyendo `preview`).
- **API de lectura (JWT)**:
  - `backend/src/repositories/links.ts`: `listTenantLinks(tenantId)`.
  - `backend/src/repositories/stats.ts`: `batchGetTotals(tenantId, codes)`, `queryHourly(tenantId, code, fromHour, toHour)` y `queryDimensions(tenantId, code)`.
  - `backend/src/services/stats.ts`: funciones puras (`sumTotals`, `ctr`, `conversionRate`, `fillHourlyCurve`, `timeToFirstEvent`, `groupByChannel`, `groupByGoal`, `groupByWeekday`, `groupByPublishHour`, `mergeDimensions`) y orquestación `getMessageStats` y `getOverviewStats`.
  - `backend/src/routes/stats.ts` montado en `backend/src/app.ts` como `/v1/stats`:
    - `GET /v1/stats/overview?tz=`
    - `GET /v1/stats/messages/:id?tz=`
  - `backend/src/types/stats.ts`: tipos de respuesta y validación zod de `tz` (zona IANA válida, por defecto `UTC`).
- **Frontend**:
  - Componente Chart de `shadcn/ui` (`frontend/src/components/ui/chart.tsx`, con Recharts).
  - Componentes genéricos en `frontend/src/components/ui/`: `KpiCard`, `TimeSeriesChart`, `BarComparisonChart`, `BreakdownList`.
  - Componentes de dominio en `frontend/src/components/metrics/`: `MessageKpis`, `MessageHourlyChart`, `LinkStatsTable`, `MessageBreakdown`, `ComparisonsGrid`, `MessagesStatsTable`.
  - `frontend/src/services/api/stats.ts`, `frontend/src/types/stats.ts`, `frontend/src/lib/format.ts`, `frontend/src/hooks/useMetricsOverview.ts`, `frontend/src/hooks/useMessageStats.ts`.
  - Páginas envoltorio `MetricsPage` (`/metrics`) y `MessageMetricsPage` (`/metrics/messages/:id`), registradas en `frontend/src/App.tsx`, activando «Métricas» en `frontend/src/config/navigation.ts` y añadiendo la acción «Ver métricas» en `MessagesTable`.
- **Plan general (`METRICAS.md`)**:
  - Actualizar el modelo de datos con `STATS#D#dim#valor`, registrar las decisiones cerradas nuevas (CTR, desglose en la misma transacción, país por `CloudFront-Viewer-Country`, parámetro `tz`, Chart de shadcn/Recharts) y añadir la nota de CloudFront delante de la API en el punto 10.
- **Tests**:
  - Unitarios: `tests/backend/lib/userAgent.test.ts`, `tests/backend/lib/country.test.ts`, `tests/backend/services/stats.test.ts`, `tests/backend/services/aggregate.test.ts` (ampliado), `tests/backend/routes/stats.test.ts`, `tests/frontend/hooks/useMetricsOverview.test.tsx`, `tests/frontend/hooks/useMessageStats.test.tsx`.
  - Integración: `tests/integration/stats.test.ts`.

## Fuera de este punto

- Filtros por rango de fechas y exportación a CSV.
- CloudFront delante de la API (punto 10; hasta entonces `country` llega como `unknown`).
- Reprocesar eventos históricos para el desglose.
- Desglose por hora.

## Decisiones e invariantes que aplica

- El `tenantId` siempre sale del JWT (`custom:tenantId`).
- Las claves de DynamoDB solo se construyen en `lib/keys.ts` y el acceso a DynamoDB solo ocurre en `repositories/`.
- Los contadores solo los escribe el agregador, manteniendo la idempotencia mediante `aggregatedAt`.
- No se guarda la IP en claro.
- Rutas finas, páginas como envoltorio, lógica en hooks, UI genérica primero y funciones cortas.

## Comprobación

- `npm run typecheck`
- `npm test`
- `npm run dev:db`, `npm run dev:api` y `npm run test:integration`
- `cd backend && npx serverless package --stage dev`
- Prueba manual con `npm run dev`: crear un mensaje, hacer clic en el enlace corto, abrir la app con `?mt=` y comprobar KPIs, curva de 48 h, desglose y comparativas en `/metrics`.
