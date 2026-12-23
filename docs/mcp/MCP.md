# Plan general del MCP de métricas

Plan maestro para el servidor MCP que configura métricas de un sitio cualquiera desde Cursor, con autenticación por clave de API.

## Historia de usuario

- **Quién**: el desarrollador de este producto, trabajando en Cursor sobre un sitio cualquiera (otro repo o una URL).
- **Necesidad**: dejar medible un sitio que todavía no tiene métricas (ni origen, ni objetivo, ni script) sin entrar al panel. Si ya las tiene, la misma llamada no duplica nada.
- **Por qué**: la configuración vive en la API privada (`/v1/settings`, `/v1/channels`, `/v1/goals`, `/v1/messages`) y hoy solo la usa el frontend.
- **Resultado observable**: en Configuración genera una clave de API, la copia una vez y la pone en el `mcp.json` de Cursor. En un repo que no tiene métricas, el agente llama a `configure_site` con la URL del sitio. La herramienta crea el origen y el objetivo, y devuelve la clave pública, el fragmento de `mt.js` (el mismo que arma `frontend/src/components/settings/SdkSnippetCard.tsx`), los pasos para instalarlo y, si pidió canal y mensaje, los enlaces `?mt=`. El agente inserta el script en ese repo. El proceso del MCP no abre el otro proyecto. La contraseña de Cognito no aparece en ningún fichero.
- **Fuera de esta historia**: consultar el panel de estadísticas, ingerir eventos, crear tenants nuevos, y varios usuarios por tenant.

## Cómo se trabaja

1. Al empezar un punto, escribir un plan corto en esta carpeta.
2. Implementar solo ese punto.
3. Revisar el código.
4. Marcar el ítem de la checklist.
5. Abrir el siguiente punto solo entonces.

No se implementa todo junto. Los planes individuales se crean al abrir cada punto; no anticiparlos.

## Lo que ya existe

- API privada con JWT. El `tenantId` sale del token en `backend/src/app.ts`, nunca del cuerpo.
- Ajustes: `GET/PUT /v1/settings`. El `PUT` sustituye la lista entera de `allowedOrigins` (máximo 50, solo `http:`/`https:`). La respuesta incluye `publicKey` y omite la sal (`backend/src/types/tenant.ts`).
- CRUD de canales, objetivos y mensajes, más `GET /v1/messages/{id}/links`. Borrar un canal u objetivo en uso, o cambiar el `type` de un objetivo en uso, responde 409.
- Un objetivo `app` más un mensaje generan enlaces directos `?mt=<code>` (`backend/src/types/link.ts`).
- Auth local: `POST /local/auth` con email, solo si `STAGE=local` (`backend/src/routes/localAuth.ts`).
- Cognito del panel solo permite `ALLOW_USER_SRP_AUTH` y `ALLOW_REFRESH_TOKEN_AUTH` (`backend/resources/cognito.yml`).
- La ruta `/v1/{proxy+}` lleva el autorizador `cognitoJwt` (`backend/serverless.yml`). API Gateway rechaza la petición antes de la Lambda si el `Authorization` no es un JWT válido. Una clave de API no pasaría por esa ruta tal como está.
- CloudFront reenvía a la API una lista blanca de cabeceras: `Authorization`, `Content-Type`, `Origin`, `x-mt-key` y otras (`backend/resources/cdn.yml`). Una cabecera nueva hay que añadirla ahí y en el CORS del `httpApi`.
- En `dev` y `prod`, panel, API y `mt.js` comparten la URL pública. El script exige `data-key` y `data-api` (`sdk-web/src/config.ts`).
- La pantalla de Configuración ya muestra la clave pública, los orígenes y el snippet (`frontend/src/pages/SettingsPage.tsx`). La lógica vive en `frontend/src/hooks/useSettings.ts` y el `fetch` en `frontend/src/services/api/`.

Se extienden el backend (autorización y CRUD de claves) y el frontend (la tarjeta en Configuración). No se toca `sdk-web/` ni Cognito. El MCP es un cliente HTTP.

## Dónde vive

Workspace `mcp/` (TypeScript): handler Streamable HTTP (`handleMcpHttp`) montado en la Lambda `main` en `/mcp`. Cursor se conecta a `{PublicBaseUrl}/mcp` con `x-mt-api-key`.

```mermaid
flowchart LR
  cursor[Cursor] -->|"POST /mcp + x-mt-api-key"| cf[CloudFront]
  cf --> lambda[LambdaMain]
  lambda -->|"/v1 con la misma clave"| cf
  lambda -->|snippet_y_enlaces| cursor
  cursor --> sitio[CodigoDelSitio]
```

## Arquitectura

- **Dueño de los datos**: sigue siendo `backend/`. El MCP no abre DynamoDB ni acepta un `tenantId`.
- **Cliente**: un `fetch` con `x-mt-api-key`. Los errores HTTP de la API (mensaje y status, incluido el 409) se devuelven como error de la herramienta.
- **Dos credenciales distintas**:
  - Clave pública `pk_…`: la de siempre. Va en el script (`x-mt-key`) y solo autoriza `POST /v1/events`. Sigue visible en Configuración.
  - Clave de API `mk_…`: secreta. Cabecera `x-mt-api-key`. Autoriza el resto de `/v1` (ajustes, canales, objetivos, mensajes, enlaces). No autoriza `/v1/events` ni la gestión de claves.
- **Gestión de claves, solo con la sesión del panel** (`Authorization` JWT):
  - `POST /v1/api-keys` con `{ name }` responde 201 y el secreto completo, una sola vez.
  - `GET /v1/api-keys` lista `id`, `name`, `prefix` y `createdAt`. Nunca el secreto.
  - `DELETE /v1/api-keys/{id}` revoca. Una petición con `x-mt-api-key` a estas rutas responde 401.
- **Qué se guarda** (el secreto en claro no se persiste):
  - `mk_` + 32 bytes en base64url. Prefijo visible: los primeros caracteres (`mk_abc123…`).
  - Hash SHA-256. Ítem de búsqueda `APIKEY#<hash> / META` con `tenantId` y `keyId`, el mismo patrón que `PUBKEY#`.
  - Ítem del tenant `TENANT#t / APIKEY#<id>` con `name`, `prefix`, `createdAt` y `keyHash`, para listar y para borrar la búsqueda al revocar.
  - Alta y revocación en una transacción. Máximo 10 claves por tenant.
- **Autorización de `/v1/*`**: se quita el autorizador `cognitoJwt` de `/v1/{proxy+}` para que una petición sin JWT llegue a la Lambda. El middleware de `backend/src/app.ts` queda como único autorizador, salvo `POST /v1/events`:
  - Con `x-mt-api-key`: resuelve el tenant por el hash. Si no existe, 401.
  - Sin ella: lee el JWT. En `local`, igual que ahora (JWT sin firma y `custom:tenantId`). En `dev` y `prod`, verifica firma, emisor y audiencia con `aws-jwt-verify` y solo entonces lee `custom:tenantId`. Hacen falta `COGNITO_USER_POOL_ID` y `COGNITO_CLIENT_ID` en el entorno de la Lambda (vacíos en `local`).
  - Sin clave ni JWT: 401.
- **CloudFront y CORS**: `x-mt-api-key` entra en la lista blanca de `MetricsApiOriginRequestPolicy` y en `allowedHeaders` del `httpApi`. Si no, la cabecera no llega a la Lambda en `dev` y `prod`.
- **Frontend**: tarjeta «Clave de API» en Configuración. Componente en `frontend/src/components/settings/`, estado en un hook, `fetch` en `frontend/src/services/api/`. La página solo compone. Crear pide un nombre; el secreto se muestra una vez, con copiar, y el texto deja claro que no es la clave pública. La lista muestra nombre, prefijo y fecha, y permite revocar.
- **MCP por HTTP**: `ANY /mcp` en la Lambda (fuera del middleware de `/v1`). Auth con `x-mt-api-key`. Transporte sin sesión y `enableJsonResponse: true`. Las herramientas llaman a `/v1` con `LINK_BASE_URL` y la misma clave. CloudFront enruta `/mcp` y `/mcp/*` a la API.
- **Herramientas** (nombres estables):
  - `get_settings`, `set_allowed_origins` (sustituye la lista, igual que el `PUT`).
  - `list_channels`, `create_channel`, `update_channel`, `delete_channel`.
  - `list_goals`, `create_goal`, `update_goal`, `delete_goal`.
  - `list_messages`, `get_message`, `create_message`, `update_message`, `delete_message`, `list_message_links`.
  - `explain_event`: entrada `name`, `conversion?` y `siteUrl?`. No envía el evento. Devuelve `code`, `example` e `install` para que el agente lo inserte en el repo. Una acción usa `mt.event`. Una conversión, o `purchase`, usa `mt.track`. Si llega `siteUrl`, busca el objetivo `app` de ese origen y no lo crea.
  - `list_funnels`, `create_funnel`, `update_funnel` sobre un objetivo `app`. `create_funnel` reutiliza un embudo con los mismos pasos y el mismo plazo, y no reactiva uno desactivado. `update_funnel` completa los campos omitidos. No hay borrado. Ambas escrituras devuelven `stepExamples` e `install` para instrumentar los pasos en el repo.
  - `configure_site`: entrada `siteUrl`, `name?`, `origin?` (por defecto el origen de `siteUrl`), `channel?` (`{ name, network, audienceSize }` o `channelId`) y `message?` (`{ title, text, publishedAt? }`, exige canal). La descripción de la herramienta dice que sirve para un sitio que todavía no tiene métricas: el agente la llama aunque el repo no tenga script, origen ni objetivo.
- **`configure_site` crea lo que falta y no duplica lo que ya está**:
  - Si el origen no está en la lista, lo añade (lee, une y hace `PUT`). No borra orígenes que ya estaban.
  - Si no hay un objetivo `app` con esa URL, lo crea. El nombre por defecto es el host. Si ya existe, lo reutiliza.
  - Con `channel`: reutiliza uno con el mismo nombre y red; si no, lo crea.
  - Con `message`: reutiliza uno con el mismo título que ya incluye ese `goalId` y actualiza `channelIds` si falta el canal; si no, lo crea.
  - Responde clave pública, orígenes, objetivo, `created` (`origin`, `goal`, `channel`, `message`: true si esta llamada los dio de alta), snippet, `trackExample`, `eventExample` y `install`.
- **`install` es para el agente que tiene el repo abierto**, no para el proceso del MCP. Son instrucciones en texto:
  - Poner el snippet en el HTML raíz, dentro de `<head>`, para que cargue en todas las páginas. Si el proyecto no tiene un HTML (SPA), en el documento que envuelve la app.
  - La visita se registra sola cuando la URL trae `?mt=<code>`.
  - Donde el sitio ya complete una conversión (registro, compra), llamar a `window.mt?.track(name, { value })`. La compra va con `orderId`.
  - Una acción como ver, añadir al carrito o compartir un producto o un artículo se registra con `window.mt?.event(name, { item, method })` y no suma conversiones. Nombres recomendados: `view_item`, `add_to_cart`, `begin_checkout`, `purchase` y `share`. No se envían datos personales. Si el agente no encuentra el punto de conversión ni el de una acción, instala igual el script y lo dice en la respuesta al desarrollador.
  - Una apk no usa el script: envía `POST /v1/events` con `site` igual al `goal.id` de la respuesta.
  - Si el repo ya incluye ese `data-key`, no inserta otro script.
  - Para registrar una acción concreta, `explain_event`. Para medir una secuencia, `list_funnels` y `create_funnel` con el `goal.id`. El `install` del embudo dice cómo emitir cada paso.
- **Varios sitios**: el mismo tenant (el de la clave). Cada sitio es otro origen y otro objetivo `app`. Cambiar de organización es cambiar `METRICS_API_KEY`, no un parámetro de la herramienta.
- **El proceso del MCP no edita el repo del sitio.** No tiene ese directorio. Quien instala el script es el agente de Cursor que tiene el proyecto abierto, siguiendo `install`, también cuando el sitio todavía no tiene métricas.
- **Tests**: en `tests/backend/`, alta (el secreto solo en el POST), listado sin secreto, revocación, 401 con clave desconocida, 401 si la clave llama a `/v1/api-keys`, y JWT de `dev`/`prod` rechazado si la firma no vale. En `tests/frontend/`, el hook de claves y las tarjetas de eventos y embudos de Documentación. En `tests/mcp/`, `fetch` simulado: la cabecera `x-mt-api-key`, alta cuando no hay origen ni objetivo (`created` e `install`), idempotencia de `configure_site`, forma del snippet, paso de errores HTTP, embudos (alta, reutilización, choque de nombre, edición parcial y `purchase` con `mt.track`) y `explain_event` (`share` con `item`, compra con `mt.track`, sin `POST /v1/events`).
- **Registro**: `mcp/README.md` y la página Documentación del panel con `url` + `headers` (sin proceso local).

## Decisiones cerradas

- El MCP habla solo con la API HTTP y se autentica con `x-mt-api-key`. Así se respetan validación, 409 e invariante del `tenantId`.
- La contraseña no va en ficheros de configuración. La clave de API se crea en el panel, se muestra una vez y se revoca ahí. Cognito no cambia: el panel sigue entrando con el JWT.
- La clave de API y la clave pública son distintas. La pública sigue en el script; la de API no sirve para `POST /v1/events` ni para crear o revocar claves.
- El autorizador JWT sale de `/v1/{proxy+}` porque API Gateway no dejaría pasar una petición sin JWT. En `dev` y `prod` la firma se verifica dentro de la Lambda con `aws-jwt-verify`. En `local` el JWT sigue sin firma.
- `configure_site` es la herramienta de alta. Un sitio sin origen, sin objetivo y sin script se configura con esa llamada: crea el origen y el objetivo, y `install` le dice al agente cómo poner el script en el repo que tiene abierto. No exige que el sitio ya tenga métricas.
- `configure_site` no inventa canal ni audiencia. Sin `channel` y `message` deja el sitio autorizado, el objetivo creado y el script listo. La respuesta indica que los enlaces salen al pasar esos datos o al usar las herramientas de mensajes.
- `set_allowed_origins` sustituye; `configure_site` solo añade. Hace falta la lectura previa porque el `PUT` no hace merge.
- Una sola URL, `METRICS_API_URL`. En `dev` y `prod` el panel, la API y `mt.js` comparten ese host, así que el cliente y el snippet usan el mismo origen. No hay segunda variable.

## Glosario

- **Sitio**: la URL de una app que se quiere medir. En el modelo es un origen permitido más un objetivo `type: app`.
- **Snippet**: el `<script src=".../mt.js" data-key data-api defer>` que ya muestra el panel.
- **Clave pública**: `pk_…`, visible, solo para la ingesta de eventos.
- **Clave de API**: `mk_…`, secreta, para configurar el tenant desde el MCP.

## Fuera de estas fases

- Estadísticas (`/v1/stats`) y cifras de embudos. Las definiciones sí se crean y se editan con `list_funnels`, `create_funnel` y `update_funnel`.
- Que el proceso del MCP abra o modifique el repo del sitio. Eso lo hace el agente de Cursor con el campo `install`.
- Alta de usuarios, invitación a un tenant o elección de tenant en la herramienta.
- Login del MCP con contraseña, SRP o un JWT pegado a mano.
- Ingesta (`POST /v1/events`) y redirección (`GET /r/{code}`). `explain_event` solo describe cómo enviar el evento desde el sitio.
- Transporte stdio local del MCP (sustituido por HTTP en el servidor).

## Checklist

- [x] **0. Este plan** en `docs/mcp/MCP.md`.
- [x] **1. Clave de API en el backend.** Alta, listado y revocación con JWT; hash y búsqueda; middleware que acepta `x-mt-api-key` o JWT verificado; cabecera en CORS y CloudFront. [`01-api-key-backend.md`](01-api-key-backend.md).
- [x] **2. Clave de API en el frontend.** Tarjeta en Configuración: crear, mostrar el secreto una vez y revocar. [`02-api-key-frontend.md`](02-api-key-frontend.md).
- [x] **3. Paquete y cliente.** Workspace `mcp/`, servidor stdio y cliente HTTP con `METRICS_API_KEY`. [`03-paquete-cliente.md`](03-paquete-cliente.md).
- [x] **4. Herramientas de configuración.** Settings, canales, objetivos, mensajes y enlaces, con los errores de la API. [`04-herramientas.md`](04-herramientas.md).
- [x] **5. `configure_site`.** Alta de un sitio que no tiene métricas, sin duplicar si ya las tiene, y respuesta con snippet e `install`. [`05-configure-site.md`](05-configure-site.md).
- [x] **6. Pruebas y registro.** Tests de la clave, del cliente y README para Cursor. [`06-pruebas-readme.md`](06-pruebas-readme.md).
- [x] **7. Embudos.** Listar, crear y editar embudos de un objetivo app desde el MCP, con ejemplos de instrumentación. [`07-embudos.md`](07-embudos.md).
- [x] **8. Eventos.** Explicar desde el MCP cómo registrar una acción o una conversión en el código del sitio, sin ingerir el evento. [`08-eventos.md`](08-eventos.md).

## Siguiente paso

Punto 8 cerrado. Las herramientas nuevas aparecen en Cursor al desplegar el MCP y recargar el servidor. En el repo del sitio se puede pedir un evento con el prompt de ejemplo de `mcp/README.md`.
