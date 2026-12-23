# Punto 5: Reporte

Plan corto del ítem 5 de [`OBJETIVOS.md`](OBJETIVOS.md).

## Parte de la historia que cubre

En cada objetivo hay un reporte. En un sitio o una apk se ven las sesiones por fuente, los mensajes y canales que le traen gente, y los eventos por nombre y por elemento. En WhatsApp y Telegram se ven clics, intención de unirse, mensajes y canales. Los embudos se ven en los puntos 6 a 8.

## Alcance

- `frontend/src/types/stats.ts`: tipos de `GoalStatsResponse`, iguales a los de la API.
- `frontend/src/services/api/stats.ts`: `getGoalStats(goalId, days)`.
- `frontend/src/hooks/useGoalStats.ts`: carga el reporte. Ignora respuestas atrasadas y no deja a la vista los datos de otro objetivo o periodo.
- `frontend/src/pages/GoalMetricsPage.tsx` y la ruta `/metrics/goals/:id` en `frontend/src/App.tsx`. Sin entrada nueva de menú.
- Componentes en `frontend/src/components/metrics/`: `GoalKpis`, `GoalEventsCard` y `GoalTrafficTables`. Reutilizan `KpiCard`, `BreakdownList` y `DataTable`.
- Periodos de 7, 30 y 90 días. Por defecto, 30. El rango de fechas se muestra en UTC, como lo devuelve la API.
- Objetivo app: sesiones, visitantes únicos desde mensajes, clics y visitas, conversiones atribuidas a mensajes con su valor, sesiones por fuente, eventos con elementos, mensajes y canales.
- WhatsApp y Telegram: clics, intención de unirse, vistas previas, mensajes y canales. Sin sesiones ni eventos.
- Cada mensaje del reporte enlaza a `/metrics/messages/:id`.
- Acceso desde el nombre y las acciones de `GoalsTable`, y desde una lista de enlaces bajo la gráfica «Por objetivo» del Dashboard.
- Tests de hook, página y accesos.

Textos que evitan malas lecturas:

- Las conversiones de los KPIs solo cuentan las que vienen de un mensaje. Los eventos incluyen todas, atribuidas o no.
- Los visitantes únicos se suman por enlace: quien usa dos enlaces cuenta en ambos.
- El valor se muestra como número, sin símbolo de moneda.
- Si no hay eventos, el vacío indica instrumentar con `mt.event` o `mt.track`.

## Fuera de este punto

- Embudos (puntos 6 a 8).
- Serie diaria, desglose por `method`, exportaciones y MCP de estadísticas.
- Cambios en el backend, en las métricas de un mensaje o en «Páginas más visitadas».
- Eventos guardados en «Sin sitio».

## Decisiones e invariantes que aplica

- El reporte responde por un objetivo. El dashboard de mensajes no se sustituye.
- El sitio o la apk usa el mismo `siteKey` de las entradas. WhatsApp y Telegram no reciben eventos de cliente: su reporte sale de los clics de enlace.
- Dos objetivos web con el mismo origen comparten datos, igual que en «Páginas más visitadas».
- Un evento cuenta en el reporte aunque no forme parte de ningún embudo.
- El panel no escribe eventos.
- `/v1/stats` exige JWT o clave de API. El `tenantId` no sale del cuerpo.
- La gráfica «Por objetivo» solo pinta visitantes únicos de mensajes. El dashboard sigue igual salvo el acceso al reporte nuevo.

## Comprobación

- Carga, error, cambio de periodo y respuesta atrasada del hook.
- Página de un objetivo app, de un grupo, vacía, con error y con cambio de periodo.
- Acceso al reporte desde Objetivos y desde la gráfica del Dashboard.
- Un objetivo app y uno de grupo, en escritorio y móvil, con `npm run dev`.
- `npm run typecheck`
- `npm test`
- `npm run build -w frontend`
