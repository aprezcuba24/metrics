# Punto 1: Captura

Plan corto del ítem 1 de [`PAGINAS-SITIO.md`](PAGINAS-SITIO.md).

## Parte de la historia que cubre

Cada entrada queda etiquetada con el sitio y la fuente (mensaje, directo, Google, IA u otro) para que, más adelante, el ranking y el dashboard puedan separar aplicaciones y mostrar porcentajes.

## Alcance

- `backend/src/lib/referrer.ts`: clasificar la fuente a partir de `viaMessage`, referrer y path de llegada.
- `backend/src/lib/site.ts`: resolver `siteKey` desde `Origin` (web) o `site` (id de objetivo app, nativo).
- Extender `EntryEvent` e `ingestEventSchema` con `site` y `referrer` de entrada; persistir `siteKey` y `source`, no el referrer.
- `backend/src/services/events.ts`: resolver sitio, clasificar fuente y guardar el entry.
- `sdk-web`: enviar `document.referrer` en el `entry` (sin `site`).
- Actualizar `docs/metricas/contrato-eventos.md` (campo `site` para nativo y `referrer`).
- Tests unitarios de clasificación, ingesta y SDK.

## Fuera de este punto

- Cambiar la clave o los contadores diarios del agregador.
- Cambiar `GET /v1/stats/pages` o el dashboard.
- Reprocesar eventos históricos.

## Decisiones e invariantes que aplica

- Con `Origin`, el sitio sale de la cabecera; se ignora `site` del cuerpo.
- Sin `Origin`, `site` es id de objetivo `app` del tenant (400 si no lo es); si no viene, `unknown`.
- Una sola fuente por entrada; `viaMessage` gana.
- El referrer se clasifica y no se persiste.
- El `tenantId` sale de la clave pública.

## Comprobación

- `npm run typecheck`
- `npm test -- tests/backend/lib/referrer.test.ts tests/backend/lib/site.test.ts tests/backend/services/events.test.ts tests/sdk-web/sdk.test.ts`
