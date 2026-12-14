# Plan general de métricas de mensajes

Plan maestro para el sistema multi-tenant de métricas de mensajes publicados en redes sociales y su impacto sobre grupos (WhatsApp, Telegram) y la aplicación (web y móvil).

## Historia de usuario

- **Quién**: una organización (tenant) que publica mensajes en redes sociales (Facebook, Instagram, X, otros grupos, etc.) para atraer personas a sus objetivos: unirse a un grupo de WhatsApp, a un grupo o canal de Telegram, o entrar en su aplicación (web o móvil).
- **Necesidad**: saber qué mensajes, qué canales de publicación y qué objetivos atraen más personas.
- **Por qué**: decidir qué publicar, dónde y hacia qué objetivo, con datos y no por intuición.
- **Resultado observable**:
  - El usuario crea un mensaje, elige los canales donde lo va a publicar y uno o varios objetivos.
  - Obtiene un enlace para cada combinación de canal y objetivo:
    - Si el objetivo es un grupo, el enlace es corto y pasa por una redirección.
    - Si el objetivo es la app, el enlace es directo a la app y lleva el parámetro `?mt=<code>`.
  - Publica el mensaje y ve en el panel los clics, las visitas a la app, los visitantes únicos, el CTR, las conversiones y la curva temporal de cada mensaje, con comparativas por canal y por objetivo.
- **Fuera de esta historia**:
  - Confirmar que alguien se unió de verdad a un grupo.
  - Atribuir instalaciones nuevas de la app móvil (deferred deep linking).
  - Leer vistas o reacciones desde las APIs de las redes.
  - Publicar mensajes automáticamente.

### Métricas de la versión 1

- **Clics (objetivos de grupo)**: redirecciones hechas por personas, por enlace, mensaje, canal y objetivo.
- **Visitas (objetivo app)**: aperturas de la app (web o móvil) con un `mt` válido, enviadas por el script.
- **Visitantes únicos**:
  - En los grupos, un hash diario de (IP, user-agent, sal del tenant). La IP nunca se guarda.
  - En la app, el `visitorId` que genera y guarda el propio script (localStorage en la web, almacenamiento local en el móvil).
- **Intención de unirse**: los visitantes únicos de los enlaces de grupo. Es la mejor aproximación posible a las uniones reales.
- **Vistas previas**: peticiones de los bots de vista previa a la redirección. Se cuentan aparte y no son clics.
- **CTR**: visitantes únicos dividido entre el tamaño de audiencia del canal de publicación, que se introduce a mano.
- **Conversiones y tasa de conversión (app)**: eventos posteriores a la visita (registro, compra, etc.) del mismo `visitorId` atribuido, divididos entre los visitantes únicos.
- **Tiempo hasta el primer clic o visita y curva por hora** durante las primeras 48 horas.
- **Comparativas**: por canal, por objetivo, por día de la semana y por hora de publicación.
- **Desglose por dispositivo o sistema operativo y por país**, cuando estén disponibles.

## Cómo se trabaja

1. Al empezar un punto, escribir un plan corto en esta carpeta.
2. Implementar solo ese punto.
3. Revisar el código.
4. Marcar el ítem de la checklist.
5. Abrir el siguiente punto solo entonces.

No se implementa todo junto. Los planes individuales se crean al abrir cada punto; no anticiparlos.

## Lo que ya existe

No hay nada: es un repositorio nuevo (`app/` solo contiene `.cursor` y `.claude`). No se reutiliza ningún sistema anterior. La app del tenant es externa a este repositorio: solo se integra con ella mediante el script o el contrato HTTP.

## Dónde vive

- `backend/`: servicio de Serverless Framework v4 en TypeScript (esbuild, Node 22), con Lambdas, HTTP API y DynamoDB.
- `frontend/`: panel en React con Vite y TypeScript. Se sirve desde S3 y CloudFront.
- `sdk-web/`: script JavaScript sin dependencias, compilado a un único archivo, que la app web incluye.
- La app móvil no tiene SDK en la versión 1: llama directamente al mismo contrato HTTP. El contrato y los ejemplos de Kotlin y Swift se documentan en `docs/metricas/`.
- `docs/metricas/`: los planes y el contrato de integración.
- **Dependencias**: el frontend depende de la API. La redirección y la ingesta de eventos no dependen ni del frontend ni de Cognito: si se cae el panel, los enlaces y la captura siguen funcionando.

## Arquitectura

```mermaid
flowchart LR
  user[UsuarioPanel] --> spa[ReactSPA]
  spa -->|"JWT Cognito"| api[HttpApiPrivada]
  persona[PersonaEnRedSocial] -->|"GET /r/code"| redirect[LambdaRedirect]
  redirect -->|302| grupo[InvitacionWhatsAppOTelegram]
  redirect --> ddb[(DynamoDBTabla)]
  persona -->|"miapp.com?mt=code"| appTenant[AppWebOMovil]
  appTenant -->|"script: POST /v1/events"| events[LambdaEventos]
  events --> ddb
  ddb -->|Streams| agg[LambdaAgregador]
  agg --> ddb
  api --> ddb
  cognito[Cognito] -->|PostConfirmation| ddb
```

- **Límites y dueño de los datos**: una sola tabla de DynamoDB (`metrics-{stage}`), cuyo dueño es `backend/`. Los contadores solo los escribe el agregador. Los eventos crudos los escriben la redirección y la ingesta.
- **Modelo de datos (diseño de tabla única)**:
  - `TENANT#t / META`: datos de la organización, la sal, la clave pública de la app y los orígenes web permitidos. Tiene una copia de búsqueda `PUBKEY#pk / META` con `tenantId`, escrita en la misma transacción.
  - `TENANT#t / CHANNEL#c`: canal de publicación con nombre, red (`facebook | instagram | x | whatsapp | telegram | other`) y tamaño de audiencia.
  - `TENANT#t / GOAL#g`: objetivo con nombre, tipo (`whatsapp_group | telegram | app`) y URL de destino (el enlace de invitación o la URL de la app).
  - `TENANT#t / MSG#m`: mensaje con título, texto, fecha de publicación y las listas de canales (`channelIds`) y objetivos (`goalIds`).
  - `TENANT#t / LINK#code`: enlace, uno por cada trío (mensaje, canal, objetivo). Tiene una copia de búsqueda `LINK#code / META` con el tenant, el mensaje, el canal, el objetivo, el tipo y la URL.
  - `TENANT#t#LINK#code / CLICK#ts#id`, `PREVIEW#ts#id`, `VISIT#ts#id` y `CONV#ts#id`: eventos crudos con TTL de 90 días.
  - `TENANT#t#LINK#code / VISITOR#hash`: escritura condicional que sirve para contar visitantes únicos.
  - `TENANT#t / ATTR#visitorId`: el último `code` atribuido a ese visitante, para asignarle las conversiones posteriores.
  - `TENANT#t#LINK#code / STATS#TOTAL`, `STATS#H#yyyy-mm-ddThh` y `STATS#D#dim#valor`: contadores que se actualizan con `ADD` (el desglose cubre `device`, `os` y `country`).
- **Extensión vs creación**: se crea todo desde cero.
- **Invariantes**:
  - En el panel, el `tenantId` sale siempre del JWT (`custom:tenantId`). En la ingesta, sale de la clave pública. Nunca sale del cuerpo de la petición.
  - Un evento solo se acepta si su `code` pertenece al tenant de la clave pública.
  - Toda clave de partición de datos de un tenant empieza por `TENANT#t`, salvo las búsquedas `LINK#code` y `PUBKEY#pk`.
  - La redirección responde siempre con 302, aunque falle el registro del clic.
  - Los enlaces de invitación de WhatsApp y Telegram no se modifican. A los enlaces de la app solo se les añade `mt`.
  - No se guarda la IP en claro.
- **Integraciones y contratos**:
  - `GET /r/{code}`: público. Solo existe para los objetivos de grupo y responde 302 a la URL de invitación.
  - `POST /v1/events`: lleva la cabecera `x-mt-key` con la clave pública y el cuerpo `{ type: "visit" | "conversion", code?, visitorId, name?, value?, ts }`. La visita lleva `code`; la conversión no lo necesita, porque se atribuye por `visitorId`.
  - `sdk-web`: `<script src=".../mt.js" data-key="pk_...">` registra la visita automáticamente si la URL trae `mt`. La conversión se envía con `mt.track("signup", { value })`.
  - `/v1/channels`, `/v1/goals`, `/v1/messages`, `/v1/messages/{id}/links`, `/v1/stats/...` y `/v1/settings`: requieren el JWT de Cognito.
- **Restricciones**:
  - Multi-tenant con aislamiento lógico en la misma tabla.
  - La clave pública es visible en el cliente: no es un secreto. Se protege con la lista de orígenes permitidos (CORS y comprobación del `Origin` en la web), la validación de que el `code` pertenece al tenant y el throttling de API Gateway.
  - Facturación bajo demanda (on-demand), sin capacidad provisionada.
  - La redirección y la ingesta escriben un solo evento; la agregación se hace de forma asíncrona.
  - Stages `dev` y `prod`.
- **Para después**:
  - SDK nativo para Android e iOS.
  - Deferred deep linking para atribuir instalaciones nuevas.
  - Bot de Telegram que cuenta las uniones reales.
  - Registro manual del número de miembros de los grupos de WhatsApp.
  - Invitar usuarios a un tenant y roles.
  - Exportación a CSV.

### Estructura de carpetas y responsabilidades

```text
app/
  package.json                # workspaces y scripts comunes
  tsconfig.base.json
  docs/metricas/              # plan general, planes por punto y contrato de integración
  backend/
    serverless.yml            # Lambda HTTP única (main) con httpApi comodín + trigger postConfirmation
    src/
      app.ts                  # aplicación Hono: rutas, middleware de tenant, onError y notFound
      main.ts                 # entrypoint Lambda: handle(app) con @hono/aws-lambda
      routes/                 # routers Hono por recurso (health, settings, channels, goals, messages, localAuth)
      handlers/               # triggers no-HTTP (postConfirmation de Cognito)
      services/               # lógica de negocio por dominio (tenants, channels, goals, messages, links, events, stats)
      repositories/           # acceso a DynamoDB por entidad; ningún otro sitio usa el cliente
      lib/                    # helpers compartidos: http (errores y parseBody), auth, dynamo, keys, ids
      types/                  # tipos de dominio y esquemas de validación
  frontend/
    src/
      pages/                  # envoltorios: componen componentes y llaman a un hook, sin lógica
      components/ui/          # genéricos y reutilizables: Button, Input, Select, Table, Modal, Card, KpiCard, Chart, EmptyState
      components/<dominio>/   # componentes de dominio construidos con los de ui (ChannelForm, LinksTable...)
      hooks/                  # toda la lógica: estado, efectos y llamadas (useChannels, useMessageStats, useAuth...)
      services/api/           # cliente HTTP y una función por endpoint
      lib/                    # formateadores y utilidades puras
      types/
  sdk-web/
    src/
      index.ts                # API pública (mt.track) y visita automática
      visitor.ts              # generar y guardar el visitorId
      transport.ts            # envío de eventos a /v1/events
      config.ts               # lectura de data-key y de la URL
  tests/
    backend/                  # espejo de backend/src/ (*.test.ts)
    frontend/                 # espejo de frontend/src/ (*.test.ts / *.test.tsx)
```

```mermaid
flowchart LR
  subgraph back [backend]
    main["main (Hono)"] --> routes --> services --> repositories --> dynamoLib[lib/dynamo]
    routes --> httpLib[lib/http]
    services --> libHelpers[lib]
  end
  subgraph front [frontend]
    pages --> domainComponents[components/dominio] --> uiComponents[components/ui]
    pages --> hooks --> apiServices[services/api]
  end
```

### Convenciones de código

- **Funciones cortas y de una sola responsabilidad**: orientativamente, menos de 30 líneas. Si crece, se extrae a un helper o a un servicio.
- **Nada de código repetido**: lo que aparece dos veces va a `lib/` (si es una utilidad) o a `services/` (si es una regla de negocio).
- **Rutas finas (Lambda HTTP única con Hono)**: todas las rutas HTTP pasan por `main` (`@hono/aws-lambda`) y los routers en `src/routes/` solo parsean, llaman a un servicio y responden, sin lógica de negocio ni acceso directo a DynamoDB. `postConfirmation` queda como Lambda aparte en `src/handlers/`.
- **Claves de DynamoDB**: se construyen solo en `lib/keys.ts`, para no repetir `TENANT#...` a mano.
- **Primero el componente genérico**: si un componente de UI puede ser genérico, va a `components/ui` y recibe datos por props, sin llamar a la API.
- **Páginas como envoltorios**: solo componen componentes y pasan lo que devuelve un hook. Toda la lógica vive en `hooks/`.
- **Llamadas a la API**: los componentes no llaman a `fetch`; solo los servicios de `services/api` lo hacen, y los hooks los usan.
- **Tests**: viven en `tests/backend/` y `tests/frontend/`, replicando la misma estructura de carpetas que el archivo que prueban, y cubren servicios, helpers y hooks.

## Decisiones cerradas

- **Canal de publicación y objetivo son entidades distintas**: un mensaje se publica en uno o varios canales y apunta a uno o varios objetivos.
- **Un enlace por cada trío (mensaje, canal, objetivo)**: es la unidad mínima de atribución.
- **Los objetivos de grupo se miden con redirección**: no hay otro punto de captura, y la unión real no es observable en la versión 1.
- **El objetivo app se mide con un enlace directo y un script dentro de la app**: así no hay salto intermedio y la app puede atribuir eventos posteriores.
- **Atribución con un único parámetro `mt`**: el `code` ya identifica el mensaje, el canal y el objetivo. No se usan UTM.
- **Atribución por `visitorId` con último toque (last touch)**: las conversiones se asignan al último `code` con el que llegó ese visitante.
- **Web con script; móvil con contrato HTTP en la versión 1**: el script web cubre el caso más común, y el móvil solo necesita leer `mt` del deep link y hacer dos llamadas HTTP.
- **Clave pública por tenant con orígenes permitidos**: el script vive en el cliente, así que no puede llevar un secreto.
- **Multi-tenant con Cognito**: el registro dispara un trigger PostConfirmation, que crea el tenant y asigna `custom:tenantId`. Hay un usuario por tenant en la versión 1.
- **Agregación con DynamoDB Streams**: la captura queda rápida y los contadores se calculan en un único sitio.
- **Tabla única de DynamoDB**: todos los patrones de acceso son por tenant, enlace, mensaje o visitante.
- **Las vistas previas de bots se separan de los clics** en la redirección.
- **HTTP API (API Gateway v2) con autorizador JWT**: es más barata y más sencilla que la REST API.
- **Capas finas, helpers compartidos y UI genérica**: en el backend los handlers delegan en servicios y repositorios; en el frontend las páginas son envoltorios, la lógica vive en hooks y se priorizan componentes genéricos en `components/ui`. Todo se mantiene en funciones cortas y sin duplicación.
- **Entorno local con serverless-offline y DynamoDB Local**: no requiere cuenta de AWS ni coste, y reutiliza los handlers y el `serverless.yml` reales. Se descartó LocalStack porque HTTP API v2 y Cognito son de pago.
- **JWT sin verificar en el stage `local`**: el `tenantId` sigue saliendo del token. El invariante se mantiene; solo se omite la verificación de la firma en local.
- **Modo de autenticación falso en el stage `local`**: un endpoint `POST /local/auth` registrado solo en `local` reutiliza `services/tenants` y devuelve un JWT sin firmar; el frontend elige entre Amplify (`cognito`) y el adaptador local según `VITE_AUTH_MODE`.
- **ID token en el autorizador JWT**: se envía el ID token de Cognito (no el access token) porque es el que incluye el atributo personalizado `custom:tenantId`.
- **UI con shadcn/ui + Tailwind v4; tema claro/oscuro/sistema persistido en localStorage**: base de componentes accesibles y personalizables con soporte nativo de modo oscuro sin parpadeo inicial.
- **Los canales se eligen en el mensaje**: el mensaje guarda `channelIds` además de `goalIds`, de modo que el punto 5 genera los enlaces a partir de `channelIds × goalIds` sin volver a preguntar.
- **Borrado bloqueado con 409**: borrar un canal u objetivo referenciado por algún mensaje responde `409 Conflict` para no dejar mensajes ni enlaces huérfanos.
- **Validación con zod en el backend**: los esquemas de entrada viven junto a los tipos en `backend/src/types/` y se validan en los handlers con `parseBody`.
- **Enlaces automáticos e idempotentes**: se sincronizan al crear o editar el mensaje. Los tríos que se quitan se conservan con `active: false` (para no perder historial) y se reactivan si vuelven.
- **Borrado de mensaje con enlaces bloqueado con 409**: igual que con canales y objetivos. En la práctica, un mensaje con enlaces no se puede borrar.
- **Cambio de objetivo**: si se cambia la URL de un objetivo, se propaga a sus enlaces (copia de búsqueda incluida). Cambiar el `type` de un objetivo en uso responde 409, para que un enlace corto no pase a ser `?mt=` ni al revés.
- **URL base de los enlaces cortos**: viene de la variable de entorno `LINK_BASE_URL` (`PublicBaseUrl` / `linkBaseUrl`). En `prod` es `https://r.vendelo360.app`; en `dev`, el hostname de CloudFront.
- **Enlace inactivo en redirección**: `GET /r/{code}` redirige con 302 y registra el clic con `active: false`, para no romper publicaciones ya hechas ni perder datos.
- **Vistas previas como evento crudo propio**: se guardan como `PREVIEW#ts#id` (separadas de `CLICK#ts#id`) con TTL de 90 días.
- **Código inexistente o de tipo `app` en `/r/{code}`**: responde 404, porque la redirección solo existe para objetivos de grupo.
- **Búsqueda de tenant por clave pública mediante ítem de búsqueda**: `PUBKEY#pk / META` con `tenantId`, escrito en la misma transacción que `TENANT#t / META` (en lugar de un GSI).
- **Edición de orígenes permitidos**: `PUT /v1/settings` permite actualizar `allowedOrigins` y se edita en la pantalla de configuración del panel.
- **Atribución en la ingesta**: una visita escribe `VISIT#` y `ATTR#visitorId` en una misma transacción; una conversión lee `ATTR#visitorId` y se guarda como `CONV#` bajo el `code` atribuido. Si no hay atribución previa, la conversión se descarta y responde 202 igualmente.
- **Comprobación de `Origin` en `/v1/events`**: si la petición trae cabecera `Origin`, debe figurar en `allowedOrigins` del tenant (si no, 403). Si no trae `Origin` (peticiones desde móvil), se acepta.
- **Validación de `code` en visitas**: en `POST /v1/events` con `type: "visit"`, el `code` debe pertenecer al tenant de la clave pública y ser de tipo `app`; en caso contrario responde 404.
- **Idempotencia en la agregación**: cada evento se agrega en una `TransactWrite` que marca `aggregatedAt` en el evento crudo (condicional), crea `VISITOR#id` si aplica y suma a `STATS#TOTAL` y `STATS#H#yyyy-mm-ddThh`. Si ya estaba marcado se omite; si solo existe `VISITOR#id`, se reintenta sin sumar `uniqueVisitors`.
- **Filtro del Stream de DynamoDB**: la Lambda `aggregate` se dispara solo en `INSERT` cuya `SK` empieza por `CLICK#`, `PREVIEW#`, `VISIT#` o `CONV#`, con `ReportBatchItemFailures` y reintentos acotados.
- **TTL de 90 días en `VISITOR#`**: los registros de visitantes únicos expiran igual que los eventos crudos para evitar crecimiento indefinido.
- **Lector de Streams local propio**: `backend/scripts/local-streams.ts` lee el Stream de DynamoDB Local con `@aws-sdk/client-dynamodb-streams` e invoca `handlers/aggregate.handler` dentro de `npm run dev`.
- **CTR y tasa de conversión**: el CTR divide visitantes únicos entre la audiencia expuesta (suma de `audienceSize` por cada par `(mensaje, canal)` distinto, sin duplicar si hay varios objetivos en el mismo canal). La tasa de conversión divide conversiones entre visitantes únicos de enlaces `app`.
- **Desglose en la misma transacción**: dispositivo y SO se obtienen con un parser propio de `user-agent` y el país desde `CloudFront-Viewer-Country` (o `unknown` si no existe); se agregan como ítems `STATS#D#dim#valor` en la misma `TransactWrite` de cada evento (excluyendo vistas previas).
- **Agregados al leer y zona horaria (`tz`)**: los totales por mensaje, canal y objetivo se calculan al leer sumando `STATS#TOTAL`. La curva de 48 h parte de `publishedAt` (o del primer evento si no hay) y las comparativas por día de la semana y hora de publicación usan el parámetro `tz` (IANA, por defecto `UTC`), excluyendo mensajes sin `publishedAt`.
- **Gráficas con Chart de shadcn/ui (Recharts)**: los componentes genéricos `TimeSeriesChart` y `BarComparisonChart` en `components/ui/` envuelven `chart.tsx` de `shadcn/ui`.
- **Una distribución CloudFront por stage (`dev` y `prod`)**: en el mismo stack de `backend/serverless.yml`, con `PriceClass_All`, comportamientos `/r/*`, `/v1/*` y `/health` hacia la HTTP API (sin caché y sin reenviar `Host`) y el resto hacia un bucket S3 privado con OAC y una CloudFront Function que reescribe rutas del SPA a `/index.html`. Panel, API y `mt.js` comparten esa misma URL pública (`PublicBaseUrl`), que también alimenta `LINK_BASE_URL` mediante `${param:linkBaseUrl}`. En `prod`, alias `r.vendelo360.app` con certificado ACM (DNS en Cloudflare, proxy off).
- **Secreto de borde para IP y país**: `EDGE_SECRET` se genera en Secrets Manager y se inyecta como cabecera `x-mt-edge` desde CloudFront. Si `EDGE_SECRET` está definido, `CloudFront-Viewer-Address` y `CloudFront-Viewer-Country` solo se aceptan cuando coincide `x-mt-edge`; en `local` va vacío.
- **Despliegue con GitHub Actions y OIDC**: `.github/workflows/deploy.yml` ejecuta verificación (`typecheck` y tests) y despliega `dev` en push a `main` y `prod` mediante `workflow_dispatch` (environment `production`), asumiendo un rol creado una sola vez con `backend/resources/github-oidc.yml`.

## Glosario

- **Tenant**: la organización dueña de los datos.
- **Canal (de publicación)**: el lugar donde se publica el mensaje, con su red y su audiencia.
- **Objetivo**: el lugar al que se quiere llevar a la persona (grupo de WhatsApp, grupo o canal de Telegram, o la app), con su URL.
- **Mensaje**: la pieza de contenido que se publica. Apunta a uno o varios objetivos.
- **Enlace**: `code` único para cada trío (mensaje, canal, objetivo). Puede ser corto (`/r/{code}`) o directo a la app (`?mt={code}`).
- **Clic**: una redirección hecha por una persona en un enlace de grupo.
- **Visita**: una apertura de la app con un `mt` válido.
- **Vista previa**: una petición de un bot de vista previa a la redirección.
- **Visitante único**: un hash diario en los grupos, o el `visitorId` en la app.
- **Intención de unirse**: los visitantes únicos de un enlace de grupo.
- **Conversión**: un evento de la app atribuido a un visitante que llegó con un `code`.
- **Clave pública**: el identificador público del tenant que usa el script para enviar eventos.

## Fuera de estas fases

- APIs de WhatsApp, Telegram, Instagram o X, incluido el bot de Telegram.
- Medir las uniones reales a los grupos.
- SDK nativo para móvil y deferred deep linking.
- Publicación automática.
- Varios usuarios por tenant y roles.
- Dominio personalizado en `dev` y DNS automatizado vía API de Cloudflare.
- Facturación.
- Exportaciones.
- Alertas.

## Checklist

- [x] **0. Este documento.** `docs/metricas/METRICAS.md`.
- [x] **1. Esqueleto.** Crear `backend/` (Serverless, TypeScript, tabla DynamoDB, health check), `frontend/` (Vite y React) y `sdk-web/` vacío, y validar con `serverless package` (sin desplegar). [`01-esqueleto.md`](01-esqueleto.md).
- [x] **2. Entorno local.** Ejecutar la API con `serverless-offline`, DynamoDB Local en Docker, cliente compartido `lib/dynamo`, script de creación de tabla, scripts de arranque y tests de integración. [`02-entorno-local.md`](02-entorno-local.md).
- [x] **3. Autenticación multi-tenant.** Cognito, trigger PostConfirmation que crea el tenant (con sal y clave pública), autorizador JWT, y login y registro en el frontend. [`03-autenticacion.md`](03-autenticacion.md).
- [x] **3.1. Diseño y layout.** Configuración de `shadcn/ui` y Tailwind v4, tema claro/oscuro/sistema y layout responsive con sidebar colapsable y pantalla de autenticación. [`03.1-diseno-layout.md`](03.1-diseno-layout.md).
- [x] **4. Canales, objetivos y mensajes.** API para crear, leer, actualizar y borrar canales, objetivos y mensajes (con varios objetivos por mensaje), más sus pantallas. [`04-canales-objetivos-mensajes.md`](04-canales-objetivos-mensajes.md).
- [x] **5. Generación de enlaces.** Un enlace por cada trío (mensaje, canal, objetivo): corto si el objetivo es un grupo, directo con `mt` si es la app. Pantalla para copiarlos. [`05-generacion-enlaces.md`](05-generacion-enlaces.md).
- [x] **6. Redirección de grupos.** `GET /r/{code}`, registro de clics y separación de las vistas previas. [`06-redireccion-grupos.md`](06-redireccion-grupos.md).
- [x] **7. Ingesta y script de la app.** `POST /v1/events` con clave pública y orígenes permitidos, `sdk-web` (visita automática y `track`) y documentación del contrato para móvil. [`07-ingesta-script-app.md`](07-ingesta-script-app.md).
- [x] **8. Agregación.** Lambda conectada al Stream que calcula totales, visitantes únicos, conversiones atribuidas y contadores por hora. [`08-agregacion.md`](08-agregacion.md).
- [x] **9. Panel de métricas.** Vista por mensaje (curva y KPIs) y comparativas por canal y por objetivo. [`09-panel-metricas.md`](09-panel-metricas.md).
- [x] **10. Producción.** Alojar el frontend y `mt.js` en S3 y CloudFront, colocar CloudFront delante de la API reenviando `CloudFront-Viewer-Country` y la IP del cliente, y configurar el despliegue de `dev` y `prod` con GitHub Actions y OIDC. [`10-produccion.md`](10-produccion.md).

## Siguiente paso

Versión 1 cerrada. Para desplegar en AWS: aplicar una sola vez `backend/resources/github-oidc.yml`, guardar `AWS_ROLE_ARN` en los environments `dev` y `production` de GitHub y hacer push a `main` (o lanzar `workflow_dispatch` para `prod`).
