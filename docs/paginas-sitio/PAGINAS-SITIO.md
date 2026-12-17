# Plan general de páginas por sitio

Separa «Páginas más visitadas» por aplicación y hace legible cada entrada (ruta, parámetros y de dónde llegó).

## Historia de usuario

- **Quién**: quien mira el dashboard y tiene varias aplicaciones (web y nativas) con la misma clave.
- **Necesidad**: ver las páginas de cada sitio por separado, reconocer la ruta y sus parámetros GET, y saber qué parte entró por mensaje, directo, búsqueda orgánica de Google o un asistente de IA.
- **Por qué**: hoy el ranking solo guarda la ruta. `/` de una app y `/` de otra son la misma fila, y la query llega pegada al path (`/producto?id=5&color=rojo`).
- **Resultado observable**: en el dashboard hay un selector de sitio. La lista de ese sitio muestra la ruta, cada parámetro como `clave=valor`, y el porcentaje de mensaje, directo y, cuando exista, Google orgánico, IA u otro sitio. El resto del dashboard (KPIs, mensajes, comparativas) sigue igual.
- **Fuera de esta historia**: filtrar todo el dashboard por sitio, rehacer el histórico, distinguir un clic de las AI Overviews de Google de un resultado orgánico clásico, y empaquetar un SDK nativo.

## Cómo se trabaja

1. Al empezar un punto, escribir un plan corto en esta carpeta.
2. Implementar solo ese punto.
3. Revisar el código.
4. Marcar el ítem de la checklist.
5. Abrir el siguiente punto solo entonces.

No se implementa todo junto. Los planes individuales se crean al abrir cada punto; no anticiparlos.

## Lo que ya existe

- `sdk-web/src/index.ts`: un `entry` por sesión con `path` y `viaMessage` (`true` si la URL trae `mt`). No envía referrer ni sitio.
- `sdk-web/src/config.ts`: `buildLandingPath` deja pathname + query y quita `mt`.
- `backend/src/services/events.ts`: si llega `Origin`, tiene que estar en `allowedOrigins`; sin `Origin` (nativo) se acepta. El origen no se guarda en el evento.
- `backend/src/lib/events.ts`: `normalizeLandingPath` trunca a 200 caracteres.
- `backend/src/lib/keys.ts`: el agregado diario es `STATS#PD#{día}#{path}` en la partición `TENANT#{id}#PAGES`. La clave no incluye sitio, así que las rutas se suman entre apps.
- `backend/src/services/stats.ts`: `getPagesStats` devuelve `{ path, entries, viaMessage }`.
- `frontend/src/components/metrics/TopPagesCard.tsx`: pinta el path crudo y, si hay, «N desde mensajes».
- Un sitio web dado de alta con `configure_site` es un origen permitido más un objetivo `type: app` cuya URL es ese origen (`docs/mcp/MCP.md`). El objetivo app ya es el nombre de la aplicación en el panel.
- No se toca la tarjeta «Páginas de entrada» del mensaje (`frontend/src/components/metrics/LandingPagesCard.tsx`): esa lista ya es de un mensaje y sale de las visitas con `mt`, no del ranking del dashboard.

## Dónde vive

Se extiende la ingesta, `sdk-web`, el agregador y `GET /v1/stats/pages`. El dashboard solo cambia `TopPagesCard`. La redirección, los KPIs y las comparativas siguen arrancando igual si esta lectura falla.

## Arquitectura

```mermaid
flowchart LR
  web[mt.js] -->|"Origin del navegador"| ingest[POST /v1/events]
  native[App nativa] -->|"site = id del objetivo"| ingest
  ingest --> classify[Sitio y fuente]
  classify --> entry[Evento entry]
  entry --> stream[Agregador]
  stream --> counter["Contador diario por sitio y ruta"]
  counter --> api[GET /v1/stats/pages]
  api --> card[Paginas mas visitadas]
```

- **Límites y dueño de datos**: el evento crudo lo escribe la ingesta. El contador lo escribe solo el agregador. El nombre visible del sitio se resuelve al leer, con los objetivos actuales.
- **Extensión vs creación**: se extienden el evento `entry`, la clave diaria y la respuesta de páginas. No hay entidad «sitio» nueva: el sitio es el objetivo `app` o, si no se puede resolver, el origen HTTP.
- **Invariantes**:
  - El `tenantId` sale de la clave pública, nunca del cuerpo.
  - Con cabecera `Origin`, el sitio sale de esa cabecera. El campo `site` del cuerpo se ignora.
  - Sin `Origin`, `site` es el id de un objetivo `app` de ese tenant. Si viene y no lo es, la petición responde 400. Si no viene, la entrada se acepta y queda en «Sin sitio» (los clientes nativos de hoy siguen enviando eventos).
  - Cada entrada cuenta en una sola fuente. `viaMessage` gana: no suma también en Google o IA.
  - No se guarda el referrer en crudo. Se clasifica y se descarta.
  - Los contadores ya escritos no se rehacen. Sin `siteKey` siguen en «Sin sitio».
- **Integraciones y contratos**: `entry` gana `site` opcional (id de objetivo) y `referrer` opcional. `mt.js` manda `document.referrer` y no manda `site`. El contrato de `docs/metricas/contrato-eventos.md` documenta el campo para nativo.
- **Restricciones**: la clave de DynamoDB sigue cabiendo (ruta ya limitada a 200 y el id de objetivo es un UUID). Varios sitios del mismo día siguen saliendo en la consulta por rango de días que ya existe.
- **Para después**: filtrar KPIs y mensajes por sitio; empaquetar SDK nativo; separar AI Overviews de Google si algún día hay una señal distinta del referrer.

## Decisiones cerradas

- **Sitio web**: el `Origin` se compara con el origen de la URL de los objetivos `app`. Un solo objetivo coincide: ese es el sitio y se muestra su nombre. Varios comparten el origen: se agrupa por origen y la etiqueta es el host. Origen permitido sin objetivo: se agrupa por origen.
- **App nativa**: identifica el sitio con el id del objetivo `app` en `site`. No se acepta un nombre libre ni una URL inventada en el cuerpo.
- **Clave del agregado**: `siteKey` es `goal:{id}`, `origin:{origen}` o `unknown`, y entra en la clave diaria junto a la ruta. Dos apps dejan de sumar la misma ruta.
- **Parámetros**: la fila sigue siendo la ruta completa (dos queries distintas no se fusionan). La API devuelve `pathname` y la lista `clave` / `valor` ya decodificada. El panel muestra la ruta y, debajo, cada parámetro como `clave=valor`.
- **Porcentajes**: de las entradas de esa fila. Mensaje = `viaMessage`. Directo = entradas que no son mensaje, ni Google, ni IA, ni otro referido. El cliente formatea con `formatPercent`. La barra de peso sobre el total del sitio se mantiene.
- **Google orgánico**: el referrer es un dominio de búsqueda Google (`google.` / `www.google.`, o el `android-app` de la app de búsqueda) y la ruta de llegada no trae `gclid`, `gbraid`, `wbraid`, `gad_source` ni `dclid`. `gemini.google.com` no cuenta como búsqueda.
- **IA**: lista fija de anfitriones y paquetes `android-app` (ChatGPT, Perplexity, Claude, Gemini, Copilot, y los equivalentes que se fijen en el módulo de clasificación). Un clic desde las AI Overviews de Google sigue contando como Google orgánico: el navegador manda el mismo referrer que una búsqueda normal.
- **Otro referido**: referrer externo que no es Google orgánico ni IA (incluye el anuncio de Google con id de clic). Solo se muestra si es mayor que cero.
- **Referrer vacío o del mismo sitio**: directo.
- **Privacidad**: el referrer puede traer consultas u otros datos. Se usa para clasificar en la ingesta y no se persiste.
- **Alcance de pantalla**: solo «Páginas más visitadas». El selector no tiene una opción «todas»: la mezcla es lo que se quiere evitar. Por defecto se abre el sitio con más entradas en el periodo.
- **Histórico**: lo ya agregado, sin sitio ni fuente, aparece en «Sin sitio» y su «directo» sigue siendo entradas menos mensaje.

## Glosario

- **Sitio**: la aplicación cuyas entradas se listan juntas. Es un objetivo `app` o, si no se resolvió, un origen HTTP.
- **siteKey**: la clave estable guardada en el contador (`goal:{id}`, `origin:{origen}` o `unknown`).
- **Fuente**: mensaje, directo, Google orgánico, IA u otro referido. Una entrada tiene una sola.

## Fuera de estas fases

- Reprocesar eventos o contadores antiguos.
- Separar AI Overviews o el modo IA de Google del orgánico.
- Filtrar KPIs, tabla de mensajes o comparativas por sitio.
- Cambiar «Páginas de entrada» dentro de un mensaje.
- Guardar la URL de referrer.
- Publicar un SDK de Android o iOS. Sí se actualizan los ejemplos del contrato.

## Checklist

- [x] **0. Este documento.** `docs/paginas-sitio/PAGINAS-SITIO.md`.
- [x] **1. Captura.** El `entry` guarda sitio resuelto y fuente clasificada. `mt.js` envía el referrer. El contrato explica `site` para nativo. [`01-captura.md`](01-captura.md).
- [x] **2. Agregación.** El contador diario suma por sitio y por fuente, y los totales viejos siguen leyéndose. [`02-agregacion.md`](02-agregacion.md).
- [x] **3. Lectura.** `GET /v1/stats/pages` devuelve sitios, ruta, parámetros y conteos. [`03-lectura.md`](03-lectura.md).
- [ ] **4. Dashboard.** Selector de sitio, parámetros legibles y porcentajes de fuente.

## Siguiente paso

Abrir el **punto 4** con un plan corto en `docs/paginas-sitio/04-dashboard.md`.
