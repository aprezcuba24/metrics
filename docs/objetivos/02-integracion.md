# Punto 2: Integración

Plan corto del ítem 2 de [`OBJETIVOS.md`](OBJETIVOS.md).

## Parte de la historia que cubre

Un sitio web envía un evento con nombre libre y, si aplica, el producto o el artículo, con `mt.event`. Una compra se envía con `mt.track` y `orderId`. Una apk usa el mismo HTTP, con los ejemplos de Kotlin y Swift. `configure_site` explica las dos llamadas.

## Alcance

- `sdk-web/src/transport.ts`: `EventPayload` gana el tipo `event` y los campos `item`, `method` y `orderId`.
- `sdk-web/src/index.ts`: `mt.event(name, options)` envía `type: "event"`. `mt.track` sigue enviando `conversion` y acepta `item`, `method` y `orderId`. Una limpieza común convierte ids numéricos a texto, recorta espacios y omite lo vacío. `value` solo se envía si es finito. Sin configuración, `event` no hace nada.
- Actualizar `docs/metricas/contrato-eventos.md`: ejemplos web de `mt.event` y de `mt.track` con `orderId`; `trackEvent` y campos nuevos en `trackConversion` de Kotlin y Swift; `site` en la conversión nativa.
- `mcp/src/tools/configureSite.ts`: añadir `eventExample`. `trackExample` no cambia. Ampliar `buildInstallText()` con `mt.event`, nombres recomendados, compra con `orderId`, no enviar datos personales y `site` con el `goal.id` en una apk.
- Actualizar `docs/mcp/MCP.md` en las líneas de la respuesta y de `install`.
- Tests de `sdk-web` y de `configure_site`.

## Fuera de este punto

- Backend, agregador, API de lectura, panel y embudos.
- SDK nativo empaquetado. Solo se actualizan los ejemplos del contrato.
- Un atributo `data-site` en `mt.js`. Una WebView con origen local que use el script sigue sin enviar `site`.

## Decisiones e invariantes que aplica

- Dos llamadas, dos significados: `mt.event` registra una acción. `mt.track` registra una conversión.
- `mt.event` no suma conversiones. `mt.track` sí sigue sumándolas.
- `mt.event(name, options)` en web. La apk usa el mismo HTTP y envía `site`.
- Nombres recomendados: `view_item`, `add_to_cart`, `begin_checkout`, `purchase` y `share`. También se admiten nombres propios, acotados como el `name` actual.
- Elemento: `item.id`, `item.type` y `item.name` opcionales. No se envían datos personales.
- Ventas desde el cliente: `orderId` evita contar dos veces la misma compra. Una compra se envía solo como conversión.
- Con `Origin`, el sitio sale de esa cabecera. Sin `Origin`, `site` es el id de un objetivo `app` de ese tenant.
- No se toca la visita, el `entry` ni la atribución por último toque.

## Comprobación

- Cuerpo de `event`, nombre vacío, id numérico, campos vacíos omitidos, `track` con campos nuevos, `track` antiguo sin cambios, `value` no finito y API sin configuración.
- `eventExample` y el texto de `install`.
- Los ejemplos de Kotlin y Swift se revisan a mano contra `ingestEventSchema`.
- `npm run typecheck`
- `npm test -- tests/sdk-web/sdk.test.ts tests/mcp/configureSite.test.ts`
- `npm run build -w sdk-web` y `npm run build -w mcp`
