# Punto 8: Ver embudos

Plan corto del ítem 8 de [`OBJETIVOS.md`](OBJETIVOS.md).

## Parte de la historia que cubre

Quien mira el reporte de un objetivo app ve, en cada embudo, cuántos recorridos superan cada paso, en cuál se pierde la gente y, cuando el recorrido trae elemento, cuál inició los que se completan. Este es el último punto de la historia.

## Alcance

- `backend/src/repositories/stats.ts`: `queryFunnelDays` y `queryFunnelItemDays`, por objetivo, embudo, versión y rango de días, con paginación. El hash del elemento se toma del final de la SK.
- `backend/src/services/stats.ts`: `getGoalStats` suma los días de la versión actual de cada embudo y une los elementos por hash, con el nombre más reciente. Las definiciones salen de `listGoalFunnels`, incluida la plantilla de venta sin guardar. Un embudo inactivo también se lee.
- `backend/src/types/stats.ts`: `GoalStatsResponse.funnels`. En un objetivo app, cada embudo trae `id`, `version`, `steps` (`name` y `count`), `completed`, `completedWithoutItem` e `items` (`id`, `type`, `name`, `count`), como máximo 50. `completed` es el último paso. `completedWithoutItem` se calcula antes del límite. WhatsApp y Telegram devuelven `[]`. Si falla la lectura, se registra el error, `funnels` es `null` y el resto del reporte responde igual.
- Panel: tipos iguales, `FunnelResults` dentro de `GoalFunnelsCard`, unido por `id` y `version`. Cada paso muestra barra, recorridos, porcentaje sobre el primer paso y cuántos se perdieron desde el anterior. Debajo, el elemento que inició los recorridos completados, con «Sin elemento» si hace falta. Esa lista no aparece si ningún completado trae elemento. Sin recorridos, el vacío nombra el primer paso.
- Tras crear o editar un embudo se recarga el reporte. «Actualizar» recarga también las definiciones. Se quita el texto de que los resultados se mostrarán más adelante.
- Textos: un recorrido cuenta en el día en que empezó y los recientes aún pueden avanzar; las cifras son de la versión actual; son recorridos, no personas.
- Tests unitarios de repositorio, servicio y panel, y ampliación del test de integración del recorrido de venta para leer el reporte.

## Fuera de este punto

- Resultados de versiones anteriores, serie diaria, tiempo entre pasos y comparación de periodos.
- Exportaciones, herramientas MCP y recálculo del histórico.
- Cambios en la ingesta, el agregador o las definiciones de embudo.

## Decisiones e invariantes que aplica

- Cada embudo muestra en qué paso se pierde la gente. En uno que acaba en venta, también qué producto inició el recorrido.
- Qué cuenta el embudo: recorridos que empiezan en el primer paso. Un paso posterior da por superados los anteriores.
- Elemento de origen: el primer elemento visto en el recorrido.
- Fecha del embudo: el recorrido entra en el día en que empezó.
- Recorrido por plazo: cada persona cuenta como máximo un recorrido por versión y plazo.
- Cambio de pasos: crea otra versión. No mezcla resultados ni recalcula el pasado.
- Un embudo solo lee nombres de eventos. No cambia cómo se ingieren ni cómo se agregan.
- El nombre del objetivo se resuelve al leer. El panel no escribe eventos.
- `/v1/stats` exige JWT o clave de API. El `tenantId` no sale del cuerpo.
- El histórico no se reprocesa.

## Comprobación

- Consultas con claves, rango y paginación.
- Suma de días, versión actual, elemento renombrado, completados sin elemento, límite de 50, grupo sin consultas y fallo que devuelve `null`.
- Panel: porcentajes y abandono, vacío, embudo inactivo, `funnels: null` y recarga tras editar.
- Integración: agregar el recorrido de venta con fechas recientes y leerlo en el reporte, aislado entre dos tenants.
- `npm run typecheck`
- `npm test`
- `npm run build -w frontend`
- `npm run test:integration` con DynamoDB local y la API en marcha (`npm run dev:db` y `npm run dev:api`)
- Revisión visual en escritorio y móvil con `npm run dev`
