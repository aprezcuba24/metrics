# Punto 2: Agregación

Plan corto del ítem 2 de [`PAGINAS-SITIO.md`](PAGINAS-SITIO.md).

## Parte de la historia que cubre

Cada entrada nueva cuenta en un solo sitio y en una sola fuente, para que el ranking deje de mezclar la misma ruta de dos aplicaciones. Lo ya agregado, sin sitio, sigue en «Sin sitio».

## Alcance

- `backend/src/lib/keys.ts`: `pageDaySk(day, siteKey, path)` → `STATS#PD#{day}#{siteKey}#{path}`.
- `backend/src/services/aggregate.ts`: `buildPageDayIncrement` lleva `siteKey` y la fuente. Sin `siteKey` → `unknown`. Sin `source` → `message` si `viaMessage`, si no `direct`.
- `backend/src/repositories/stats.ts`: `applyPageEntry` suma `entries` y un contador de fuente (`viaMessage`, `google`, `ai` o `referral`). `direct` no se guarda. `queryPageDays` lee filas viejas como `unknown` y fuentes faltantes como `0`.
- Tests de `pageDaySk` y del incremento diario.

## Fuera de este punto

- Cambiar el cuerpo de `GET /v1/stats/pages` (sigue agrupando solo por `path`).
- `TopPagesCard` y el selector de sitio.
- Reprocesar eventos o contadores antiguos.
- Guardar el referrer.

## Decisiones e invariantes que aplica

- `siteKey` entra en la clave diaria junto a la ruta.
- Una entrada, una fuente. Mensaje sigue siendo el contador `viaMessage`.
- Sin `siteKey`, la fila es «Sin sitio». El directo histórico es entradas menos mensaje.
- No se rehacen contadores ya escritos.

## Comprobación

- `npm run typecheck`
- `npm test -- tests/backend/services/aggregate.test.ts tests/backend/services/stats.test.ts`
