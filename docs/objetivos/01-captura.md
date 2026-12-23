# Punto 1: Captura

Plan corto del ítem 1 de [`OBJETIVOS.md`](OBJETIVOS.md).

## Parte de la historia que cubre

Un sitio o una apk puede enviar un evento con nombre libre y, si aplica, el producto o el artículo. Una conversión de alguien que no llegó por un mensaje deja de descartarse: queda guardada en el objetivo. Una compra reenviada con el mismo `orderId` no se guarda dos veces.

## Alcance

- `backend/src/types/event.ts`: tipo `event` con `name` obligatorio. Campos opcionales `item`, `method` y `orderId` en `event` y en `conversion`. Tipo `GoalEvent`.
- `backend/src/lib/keys.ts`: claves del evento por visitante y de la marca de compra.
- `backend/src/lib/site.ts`: si el `Origin` es un contenedor local (`localhost` o `appassets.androidplatform.net`) y llega `site`, manda `site`. En cualquier otro origen se sigue ignorando.
- `backend/src/repositories/events.ts`: `putGoalEvent` escribe el evento, el `CONV#` si hay atribución y la marca si hay `orderId`, en una transacción. Devuelve `"stored"` o `"duplicate"`.
- `backend/src/services/events.ts`: resolver el sitio en `event` y `conversion` con la misma regla que `entry`. Conversión sin sitio pero atribuida: `goal:{attribution.goalId}`. Conversión sin atribución: se guarda el evento y no se crea `CONV#`. Compra repetida: 202 y no se escribe nada.
- Actualizar `docs/metricas/contrato-eventos.md` (cuerpo de `event`, campos nuevos de `conversion`, `orderId`, WebView y códigos).
- Tests unitarios de esquema, claves, sitio e ingesta, y de integración de conversión sin mensaje y compra duplicada.

## Fuera de este punto

- `mt.event` y los campos nuevos en `sdk-web`, y `configure_site` (punto 2).
- Agregador, filtro del Stream y contadores (punto 3).
- API de lectura, panel y embudos.
- Ejemplos de Kotlin y Swift (punto 2).

## Decisiones e invariantes que aplica

- Con `Origin`, el sitio sale de esa cabecera y se ignora `site`, salvo un contenedor local que envía `site`. Sin `Origin`, `site` es el id de un objetivo `app`; si viene y no lo es, 400.
- Una conversión con atribución sigue creando `CONV#`. Sin atribución no se crea `CONV#` y sí se guarda el evento del objetivo.
- `orderId` evita contar dos veces la misma compra. Una compra se envía solo como `conversion`.
- El `tenantId` sale de la clave pública.
- El TTL de eventos crudos sigue en 90 días.
- No se toca el agregador, la visita ni la atribución por último toque.

## Comprobación

- `npm run typecheck`
- `npm test -- tests/backend/types/event.test.ts tests/backend/lib/keys.test.ts tests/backend/lib/site.test.ts tests/backend/services/events.test.ts tests/backend/routes/events.test.ts`
- `npm run test:integration` con DynamoDB local y la API en marcha (`npm run dev:db` y `npm run dev:api`)
