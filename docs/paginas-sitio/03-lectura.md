# Punto 3: Lectura

Plan corto del ítem 3 de [`PAGINAS-SITIO.md`](PAGINAS-SITIO.md).

## Parte de la historia que cubre

Quien mira el ranking puede recibir, por API, las páginas de cada aplicación por separado, con la ruta y sus parámetros GET ya separados, y los conteos de cada fuente. El selector y los porcentajes en pantalla son el punto 4.

## Alcance

- Respuesta de `getPagesStats` en `backend/src/types/stats.ts` y `backend/src/services/stats.ts`. Se quita el `pages` plano. Cada sitio agrupa sus días y la misma ruta no se suma entre sitios.
- Partir la ruta guardada en pathname y parámetros decodificados, con la misma base `http://x` que `normalizeLandingPath`.
- Resolver el nombre visible al leer, con `listGoals`, en `backend/src/lib/site.ts`.
- Tests de `tests/backend/services/stats.test.ts` y el mock de `tests/backend/routes/stats.test.ts`.

Forma de la respuesta:

- `days`, `totalEntries` (suma de todos los sitios, antes del límite) y `sites`.
- Cada sitio: `siteKey`, `name`, `entries` (suma completa de ese sitio) y `pages` (máximo 50, las de más entradas).
- Cada página: `path` (la fila tal cual está guardada), `pathname`, `params` (`key` / `value` ya decodificados, en el orden de la query), `entries`, `viaMessage`, `direct`, `google`, `ai`, `referral`.
- `direct = max(0, entries - viaMessage - google - ai - referral)`. En filas viejas, google, IA y referido valen 0, así que el directo sigue siendo entradas menos mensaje.
- Sitios ordenados por entradas y, a igualdad, por nombre. Páginas por entradas y, a igualdad, por `path`.
- Nombres: `unknown` → `Sin sitio`; `goal:{id}` → nombre actual del objetivo, o `Sitio eliminado` si ya no existe; `origin:{origen}` → host de ese origen (si no parsea, el origen en crudo).

`GET /v1/stats/pages` no cambia de ruta ni de query (`days` 7, 30 o 90). La ruta en `backend/src/routes/stats.ts` sigue delegando.

## Fuera de este punto

- `TopPagesCard`, el selector, `formatPercent` y los tipos del frontend. Hasta el punto 4 la tarjeta lee `data.pages`, no lo encuentra y muestra el vacío. El resto del dashboard no usa esta respuesta.
- `LandingPagesCard`.
- Agregador, ingesta, `sdk-web` y el contrato de eventos.
- Reprocesar contadores antiguos.

## Decisiones e invariantes que aplica

- El nombre del sitio se resuelve al leer, con los objetivos actuales. No hay entidad «sitio» nueva.
- `siteKey` es `goal:{id}`, `origin:{origen}` o `unknown`. Sin `siteKey`, la fila es «Sin sitio».
- La fila sigue siendo la ruta completa: dos queries distintas no se fusionan. La API añade `pathname` y la lista decodificada.
- Los porcentajes los calcula el cliente en el punto 4. Aquí solo salen conteos. Una entrada, una fuente; el directo no está guardado y se deriva.
- No se rehacen contadores. No se lee ni se guarda el referrer.
- El límite de 50 pasa a ser por sitio, para que el sitio que el punto 4 abra por defecto (el de más entradas) tenga su propio ranking.

## Comprobación

- `npm run typecheck`
- `npm test -- tests/backend/services/stats.test.ts tests/backend/routes/stats.test.ts`
