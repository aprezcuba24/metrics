# Punto 4: Dashboard

Plan corto del ítem 4 de [`PAGINAS-SITIO.md`](PAGINAS-SITIO.md).

## Parte de la historia que cubre

Quien mira el dashboard elige un sitio y ve, para ese sitio, la ruta, los parámetros GET como `clave=valor` y el porcentaje de mensaje, directo y, cuando exista, Google orgánico, IA u otro referido. KPIs, mensajes y comparativas no cambian.

## Alcance

- Alinear `PageEntryRow` y `PagesStatsResponse` en `frontend/src/types/stats.ts` con la respuesta de `GET /v1/stats/pages` (`sites`, `pathname`, `params`, conteos de fuente).
- En `frontend/src/components/metrics/TopPagesCard.tsx`: selector de sitio (`aria-label="Sitio"`) junto al periodo, sin opción «todas». Valor = `siteKey`, etiqueta = `name`.
- Por defecto, el primer sitio de la respuesta (el de más entradas). Si el `siteKey` elegido sigue en la respuesta nueva (también al cambiar de periodo), se mantiene; si no, vuelve el de más entradas.
- Cada fila: `pathname` en monoespacio, conteo con peso sobre `site.entries`, barra con `page.entries / site.entries`, parámetros `clave=valor` debajo, y fuentes (Mensaje y Directo siempre; Google orgánico, IA y Otro sitio solo si el conteo es mayor que cero). Porcentaje de fuente = conteo / `entries` de la fila, con `formatPercent`.
- Lista pintada en la propia tarjeta (mismos `Card` y barra que `BreakdownList`). No se modifica `BreakdownList`: la clave de fila es `path` y el total de la barra es el del sitio.
- Actualizar el `describe` de `TopPagesCard` en `tests/frontend/components/landingPages.test.tsx`.

## Fuera de este punto

- `LandingPagesCard`, KPIs, tabla de mensajes y comparativas.
- Ingesta, agregador, `sdk-web` y el contrato de eventos.
- Reprocesar contadores antiguos.

## Decisiones e invariantes que aplica

- El selector no mezcla sitios. No hay opción «todas».
- El nombre del sitio se muestra tal cual lo resolvió la lectura.
- Una entrada, una fuente. El cliente no recalcula el directo: usa el conteo de la API.
- No se muestra el referrer ni el `path` con la query pegada.
- El resto del dashboard sigue arrancando igual si esta lectura falla.

## Comprobación

- `npm run typecheck`
- `npm test -- tests/frontend/components/landingPages.test.tsx`
