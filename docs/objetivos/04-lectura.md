# Punto 4: Lectura

Plan corto del ítem 4 de [`OBJETIVOS.md`](OBJETIVOS.md).

## Parte de la historia que cubre

Quien mira el panel puede pedir, por API, el reporte de un objetivo en 7, 30 o 90 días. En un sitio o una apk aparecen las sesiones por fuente, los mensajes y canales que le traen gente, y los eventos por nombre y por elemento. En WhatsApp y Telegram aparecen clics, intención de unirse, mensajes y canales. La página del reporte es el punto 5.

## Alcance

- `GET /v1/stats/goals/:id?days=7|30|90` en `backend/src/routes/stats.ts`. Por defecto, 30. Periodo inválido: 400. Objetivo inexistente o de otro tenant: 404.
- Tipos de la respuesta en `backend/src/types/stats.ts`. Se reutiliza `pagesQuerySchema` para `days`. Límite de 50 mensajes y 50 elementos por evento.
- `goalSiteKeys` en `backend/src/lib/site.ts`: `goal:{id}` y, si la URL tiene origen, `origin:{origen}`.
- Consultas en `backend/src/repositories/stats.ts`: días de evento y de elemento de una clave de sitio, con paginación. El hash del elemento se toma del final de la SK. `queryHourly` pagina y no cambia de firma.
- `getGoalStats` en `backend/src/services/stats.ts`. Reutiliza `dayStringsBack`, `sumTotals`, `pageSourceCounts`, `queryPageDays` y `listLinksByGoal`.
- Tests unitarios de sitio, repositorio, servicio y ruta, y de integración del reporte.

Forma de la respuesta:

- `goal` (`id`, `name`, `type`, `url`), `days`, `from` y `to` (días UTC).
- `totals`: clics, vistas previas, visitas, visitantes únicos, conversiones, valor y `joinIntent`.
- `sessions`: `total`, `viaMessage`, `direct`, `google`, `ai` y `referral`. `null` en WhatsApp y Telegram.
- `messages` y `channels`: id, nombre y contadores. Solo filas con clics, visitas o conversiones en el periodo, ordenadas por visitantes únicos. Como máximo 50 mensajes.
- `events`: `type`, `name`, `count`, `value` e `items` (`id`, `type`, `name`, `count`, `value`), ordenados por `count`. `event` y `conversion` con el mismo nombre son filas distintas. Vacío en WhatsApp y Telegram.
- `totals` se calcula antes de aplicar el límite.

Qué significan las cifras:

- Los clics, visitas, conversiones, mensajes y canales del periodo salen de sumar `STATS#H#` de cada enlace entre `{from}T00` y `{to}T23`.
- Los visitantes únicos son personas vistas por primera vez en cada enlace dentro del periodo. Quien ya había entrado antes no vuelve a contar, y quien usa dos enlaces cuenta en ambos.
- No hay CTR ni tasa de conversión: la audiencia no está fechada, y una conversión del periodo puede venir de alguien que entró antes.
- Las sesiones suman las entradas de «Páginas más visitadas» de las claves de sitio del objetivo. El directo se deriva igual que allí.
- Los eventos suman los contadores diarios de esas claves. Un elemento une los días por hash y muestra el nombre más reciente.
- Los eventos anteriores al punto 3 no aparecen: el histórico no se reprocesa.

## Fuera de este punto

- Página, accesos y tipos del frontend (punto 5).
- Embudos (puntos 6 a 8).
- Eventos guardados en «Sin sitio»: no pertenecen a ningún objetivo.
- Serie diaria, desglose por `method` y herramientas MCP de estadísticas.
- Rehacer el overview por mensaje ni los contadores de mensajes y de páginas.

## Decisiones e invariantes que aplica

- El reporte responde por un objetivo. El dashboard de mensajes no se sustituye.
- El sitio o la apk usa el mismo `siteKey` de las entradas. WhatsApp y Telegram no reciben eventos de cliente: su reporte sale de los clics de enlace.
- Dos objetivos web con el mismo origen comparten datos, igual que en «Páginas más visitadas».
- El nombre del objetivo se resuelve al leer.
- `STATS#TOTAL` sigue siendo la fuente del overview por mensaje.
- Los contadores viejos de mensajes y de páginas no se rehacen.
- Un evento cuenta en el reporte aunque no forme parte de ningún embudo. Los embudos no se leen en este punto.
- `/v1/stats` exige JWT o clave de API. El `tenantId` no sale del cuerpo.

## Comprobación

- Objetivo app con `goal:` y `origin:` sumados, y sesiones de otro sitio excluidas.
- Objetivo de grupo sin sesiones ni eventos.
- Límites del periodo, unión de elementos con nombre cambiado, límite de 50 y 404.
- Paginación de las consultas, y ruta con valor por defecto, 7 días y 400.
- Integración: agregar una visita, un evento con elemento y una conversión sin mensaje con fechas recientes, y leer el reporte.
- `npm run typecheck`
- `npm test -- tests/backend/lib/site.test.ts tests/backend/repositories/stats.test.ts tests/backend/services/stats.test.ts tests/backend/routes/stats.test.ts`
- `npm run test:integration` con DynamoDB local y la API en marcha (`npm run dev:db` y `npm run dev:api`)
