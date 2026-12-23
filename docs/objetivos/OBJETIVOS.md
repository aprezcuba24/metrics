# Plan general del reporte por objetivo

Añade una lectura de métricas centrada en cada objetivo, con eventos genéricos de sitios y apk y embudos definidos a partir de esos eventos.

## Historia de usuario

- **Quién**: quien mira el panel y mide varios objetivos: sobre todo sitios y apk, y también grupos de WhatsApp y Telegram.
- **Necesidad**: ver las métricas desde el objetivo, no desde el mensaje. En un sitio o una apk, saber cuántas veces se hace una acción sobre un producto o un artículo (por ejemplo compartirlo) y si se recorre un embudo: una secuencia de eventos, como entrar por un producto y terminar en una venta.
- **Por qué**: el panel actual explica el rendimiento de cada mensaje. No responde qué ocurre dentro de un sitio o una apk cuando la persona no llegó por un mensaje, ni cuántas personas completan una secuencia de acciones.
- **Resultado observable**:
  - En cada objetivo de tipo app hay un reporte con sesiones por fuente, mensajes y canales que le traen gente, eventos por nombre y por elemento, y embudos.
  - Un sitio o una apk puede enviar un evento con nombre libre y, si aplica, el producto o el artículo.
  - Una conversión de alguien que no llegó por un mensaje ya no se descarta: cuenta en el objetivo.
  - Cada embudo muestra en qué paso se pierde la gente. En uno que acaba en venta, también qué producto inició el recorrido.
  - Un evento cuenta en el reporte aunque no forme parte de ningún embudo.
  - Los objetivos de WhatsApp y Telegram muestran clics, intención de unirse, mensajes y canales.
- **Fuera de esta historia**: confirmar la venta en un servidor, reconstruir el histórico, unir a la misma persona entre web y apk, y publicar un SDK nativo.

## Cómo se trabaja

1. Al empezar un punto, escribir un plan corto en esta carpeta.
2. Implementar solo ese punto.
3. Revisar el código.
4. Marcar el ítem de la checklist.
5. Abrir el siguiente punto solo entonces.

No se implementa todo junto. Los planes individuales se crean al abrir cada punto; no anticiparlos.

## Lo que ya existe

- `backend/src/services/stats.ts`: `byGoal` suma los `STATS#TOTAL` de los enlaces de mensajes. No hay vista propia del objetivo. El reporte del objetivo suma `STATS#H#` de cada enlace dentro del periodo. `STATS#TOTAL` sigue siendo la fuente del overview por mensaje, que no se toca.
- `frontend/src/components/metrics/ComparisonsGrid.tsx`: la gráfica «Por objetivo» solo pinta visitantes únicos de mensajes. El dashboard sigue igual salvo el acceso al reporte nuevo.
- `backend/src/types/goal.ts`: un objetivo tiene nombre, tipo (`whatsapp_group | telegram | app`) y URL. CRUD en `backend/src/routes/goals.ts` y pantalla en `frontend/src/pages/GoalsPage.tsx`. Se extiende la lectura; el alta y el borrado no cambian de reglas.
- `backend/src/services/events.ts`: `POST /v1/events` acepta `visit`, `conversion` y `entry`. Una conversión sin `ATTR#visitorId` se descarta y responde 202. Se extiende la ingesta; ese descarte para el mensaje se mantiene.
- `backend/src/repositories/events.ts`: la visita escribe `VISIT#` y `ATTR#` en la misma transacción. La atribución por último toque no se toca.
- `backend/src/lib/site.ts`: `resolveSiteKey` usa el `Origin` en web y el id del objetivo `app` en `site` cuando no hay `Origin`. Se reutiliza; no se inventa otra resolución de sitio.
- `backend/src/lib/referrer.ts`: clasifica la fuente de un `entry`. Esa clasificación ya alimenta «Páginas más visitadas».
- `sdk-web/src/index.ts`: envía `entry` y, si hay `mt`, `visit`. `mt.track` manda una conversión. Se añade `mt.event` sin cambiar la visita ni el `track` actuales.
- `docs/metricas/contrato-eventos.md`: contrato HTTP y ejemplos de Kotlin y Swift. Se actualiza; no hay SDK nativo empaquetado.
- `mcp/src/tools/configureSite.ts`: `trackExample` e `install` solo mencionan `mt.track`. Se extienden en el punto de integración.
- `backend/src/handlers/aggregate.ts` y `backend/serverless.yml`: el Stream agrega `CLICK#`, `PREVIEW#`, `VISIT#`, `CONV#` y `ENTRY#`. Hay que añadir el prefijo del evento de objetivo cuando exista.
- `backend/scripts/local-streams.ts`: usa `isAggregatableSk`. El lector local sigue esa misma función.
- `frontend/src/components/metrics/TopPagesCard.tsx` y `GET /v1/stats/pages`: ranking de entradas por sitio. El reporte del objetivo reutiliza esas entradas; no sustituye esta tarjeta.
- `frontend/src/pages/MessageMetricsPage.tsx` y `LandingPagesCard.tsx`: métricas de un mensaje. No se tocan.
- `backend/src/services/redirect.ts`: clics de grupo. No se toca.
- `frontend/src/App.tsx` y `frontend/src/config/navigation.ts`: rutas y menú actuales. El reporte es una ruta nueva, no una entrada nueva de menú.
- `backend/src/app.ts`: `/v1/stats` exige JWT o clave de API. La ingesta sigue autenticándose solo con la clave pública.

## Dónde vive

Se extienden la ingesta, `sdk-web`, el contrato, el agregador y las estadísticas. El panel gana una página de reporte por objetivo. Las definiciones de embudo viven en la partición del tenant, junto al objetivo.

La redirección, los KPIs de mensaje y «Páginas más visitadas» siguen arrancando si esta lectura falla. La ingesta de `visit` y `entry` no depende del reporte.

## Arquitectura

```mermaid
flowchart LR
  web[mt.js] --> ingest["POST /v1/events"]
  apk[APK] -->|"site = id del objetivo"| ingest
  ingest --> raw["Evento por visitante"]
  ingest -->|"conversion con mensaje"| conv["CONV actual"]
  raw --> agg[Agregador]
  agg --> counters["Contadores por sitio y dia"]
  agg --> funnel["Avance del embudo"]
  counters --> api["GET /v1/stats/goals/:id"]
  funnel --> api
  api --> panel["Reporte del objetivo"]
```

- **Límites y dueño de datos**: el evento crudo lo escribe la ingesta. Los contadores y el avance del embudo los escribe solo el agregador. El nombre del objetivo se resuelve al leer. El panel no escribe eventos.
- **Extensión vs creación**: se extienden `conversion`, `mt.track`, el contrato y el overview de enlaces. Se crean el tipo de evento genérico, `mt.event`, los contadores por sitio, el reporte del objetivo y los embudos. El objetivo sigue siendo la entidad de siempre: no hay entidad «sitio» nueva.
- **Invariantes**:
  - El `tenantId` de la ingesta sale de la clave pública. El del panel sale del JWT o de la clave de API. Nunca del cuerpo.
  - Con cabecera `Origin`, el sitio sale de esa cabecera y se ignora `site`, salvo que el `Origin` sea un contenedor local (`localhost` o `appassets.androidplatform.net`) y llegue `site`: entonces manda `site`. Sin `Origin`, `site` es el id de un objetivo `app` de ese tenant; si viene y no lo es, 400.
  - Una conversión sigue atribuyéndose al último mensaje del visitante para las métricas de mensaje. Si no hay atribución, no se crea `CONV#` y sí se guarda el evento del objetivo.
  - `mt.event` no suma conversiones. `mt.track` sí sigue sumándolas.
  - Un evento se guarda y se cuenta aunque no pertenezca a ningún embudo.
  - Un embudo solo lee nombres de eventos. No cambia cómo se ingieren ni cómo se agregan.
  - Los contadores viejos de mensajes y de páginas no se rehacen.
  - Un recorrido de embudo cuenta en el día UTC en que empezó.
- **Integraciones y contratos**:
  - `POST /v1/events` gana un tipo de evento genérico con `name`, `site` opcional, `item` opcional, `method` opcional y `orderId` opcional en la compra.
  - `mt.event(name, options)` en web. La apk usa el mismo HTTP y envía `site`.
  - `GET /v1/stats/goals/:id` con periodos de 7, 30 y 90 días.
  - La API y el panel de definición de embudos se fijan al abrir ese punto.
- **Restricciones**:
  - La clave pública es visible. Los eventos del cliente sirven para analizar, no para contabilidad.
  - Tabla única de DynamoDB, facturación bajo demanda. El TTL de eventos crudos sigue en 90 días.
  - El límite actual de API Gateway es 100 peticiones por segundo y se revisa antes de producción.
  - Stages `local`, `dev` y `prod`.
- **Para después**: confirmación de venta desde servidor, SDK nativo, identidad entre dispositivos, desglose de una compra en varios productos, alertas y exportaciones.

## Decisiones cerradas

- **Reporte por objetivo**: la pantalla nueva responde por un objetivo. El dashboard de mensajes no se sustituye.
- **Objetivo app frente a grupo**: el sitio o la apk se identifica con el mismo `siteKey` de las entradas (`goal:{id}`, `origin:{origen}` o `unknown`). WhatsApp y Telegram no reciben eventos de cliente: su reporte sale de los clics de enlace.
- **Dos llamadas, dos significados**: `mt.event` registra una acción. `mt.track` registra una conversión. Un embudo puede leer ambas.
- **Nombres recomendados**: `view_item`, `add_to_cart`, `begin_checkout`, `purchase` y `share`. También se admiten nombres propios, acotados como el `name` actual.
- **Elemento**: `item.id`, `item.type` y `item.name` opcionales. Sirven para contar, por ejemplo, cuántas veces se compartió cada producto o artículo. No se envían datos personales.
- **Conversión sin mensaje**: se guarda en el objetivo. Deja de desaparecer del panel. Las métricas de mensaje siguen exigiendo atribución.
- **Sitio de una conversión**: misma regla que el `entry`. Si la apk no envía `site` y la conversión está atribuida, se usa el objetivo del mensaje. Si no hay sitio ni atribución, queda en «Sin sitio».
- **Ventas desde el cliente**: quien compra es el sitio o la apk. `orderId` evita contar dos veces la misma compra. No hay ingesta desde servidor en estas fases.
- **Eventos independientes**: cada evento se registra y se muestra en el reporte del objetivo. No hace falta declararlo como paso de un embudo.
- **Embudos genéricos**: un embudo es una secuencia de nombres de evento de ese objetivo. Puede mezclar `mt.event` y `mt.track`. Un mismo evento puede no estar en ningún embudo, o estar en varios.
- **Plantilla de venta**: ver producto, carrito, iniciar compra y compra. Es el ejemplo por defecto, activo en cada objetivo app. No es el único embudo posible.
- **Varios embudos**: de 2 a 8 pasos, hasta 5 por objetivo, y un plazo de 1, 7 o 30 días. Por defecto, 7. Se pueden crear, editar y desactivar.
- **Qué cuenta el embudo**: recorridos que empiezan en el primer paso. Un paso posterior da por superados los anteriores, para que, en el ejemplo de venta, una compra sin carrito también cuente.
- **Recorrido por plazo**: cada persona cuenta como máximo un recorrido por versión y plazo. Al vencer el plazo, el siguiente primer paso abre otro. Completar el embudo no lo reinicia, para que una segunda compra dentro del plazo no vuelva a contar.
- **Elemento de origen**: el primer elemento visto en el recorrido, aunque el último paso hable de otro. Si el recorrido no trae elemento, el embudo igual cuenta los pasos.
- **Fecha del embudo**: el recorrido entra en el día en que empezó, para que un porcentaje no pase del 100 %.
- **Cambio de pasos**: crea otra versión. No mezcla resultados ni recalcula el pasado.
- **Moneda**: `value` se suma sin convertir. Cada objetivo usa una sola moneda.
- **WebView**: una apk que envía `Origin` hoy hace que se ignore `site`. El punto 1 comprueba ese caso y lo deja resuelto sin romper la regla de los sitios web.
- **Histórico**: los eventos nuevos empiezan al desplegar e instrumentar. No se reprocesa lo ya guardado.
- **`visitorId`**: sigue siendo por dispositivo. Ver en la web y comprar en la apk son dos visitantes.
- **Origen compartido**: dos objetivos web con el mismo origen comparten datos, igual que en «Páginas más visitadas».

## Glosario

- **Objetivo app**: sitio o apk dado de alta como objetivo `type: app`.
- **Evento de objetivo**: acción enviada por el sitio o la apk. Puede ser genérica o una conversión.
- **Elemento**: el producto o el artículo sobre el que ocurre la acción.
- **Embudo**: secuencia de pasos de un objetivo app, con un plazo para completarlos.
- **Recorrido**: un visitante que empezó el primer paso de una versión del embudo. Mientras el plazo no vence, esa persona no abre otro recorrido de la misma versión.
- **Elemento de origen**: el primer elemento visto en ese recorrido.
- **Paso superado**: el visitante llegó a ese paso o a uno posterior dentro del plazo.

## Fuera de estas fases

- Confirmar ventas desde un servidor, Odoo, una tienda o una pasarela de pago.
- Publicar un SDK de Android o iOS. Sí se actualizan los ejemplos del contrato.
- Unir el `visitorId` de la web con el de la apk.
- Desglosar una compra en varios productos.
- Reprocesar eventos o contadores antiguos.
- Filtrar el dashboard de mensajes por sitio.
- Cambiar la redirección de grupos o las métricas de un mensaje.
- Alertas, exportaciones y herramientas MCP de estadísticas.
- Tratar estos números como contabilidad o como prueba de un pago.

## Checklist

- [x] **0. Este documento.** `docs/objetivos/OBJETIVOS.md`.
- [x] **1. Captura.** El evento genérico, las conversiones sin mensaje y las compras sin duplicar quedan guardados. [`01-captura.md`](01-captura.md).
- [x] **2. Integración.** `mt.event`, ejemplos de Kotlin y Swift, e instrucciones de `configure_site`. [`02-integracion.md`](02-integracion.md).
- [x] **3. Agregación.** Contadores diarios por objetivo, evento y elemento. [`03-agregacion.md`](03-agregacion.md).
- [x] **4. Lectura.** `GET /v1/stats/goals/:id` con periodos de 7, 30 y 90 días. [`04-lectura.md`](04-lectura.md).
- [x] **5. Reporte.** Página `/metrics/goals/:id`, con acceso desde Objetivos y el Dashboard. [`05-reporte.md`](05-reporte.md).
- [x] **6. Definir embudos.** Plantilla de venta como ejemplo, API y varios embudos editables por objetivo. [`06-definir-embudos.md`](06-definir-embudos.md).
- [x] **7. Calcular embudos.** Avance por visitante, pasos y elemento de origen. Los eventos fuera de un embudo siguen contando. [`07-calcular-embudos.md`](07-calcular-embudos.md).
- [x] **8. Ver embudos.** Pasos, abandono y, cuando el recorrido trae elemento, cuál inició cada recorrido completado. [`08-ver-embudos.md`](08-ver-embudos.md).

## Siguiente paso

No queda ningún punto pendiente de esta historia.
