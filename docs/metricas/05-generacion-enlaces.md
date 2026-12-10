# Punto 5: Generación de enlaces

Plan corto del ítem 5 de [`METRICAS.md`](METRICAS.md).

## Parte de la historia que cubre

Permite que cada mensaje genere automáticamente un enlace por cada combinación de canal de publicación y objetivo (corto `/r/{code}` para objetivos de grupo y directo con `?mt={code}` para la app) y que el usuario pueda verlos y copiarlos desde el panel.

## Alcance

- **Backend**:
  - Claves `LINK_PREFIX`, `linkSk(code)` y `linkLookupPk(code)` en `backend/src/lib/keys.ts`, y generador `newLinkCode()` (base62 de 8 caracteres) en `backend/src/lib/ids.ts`.
  - Tipos `Link` y `LinkView` en `backend/src/types/link.ts`.
  - Repositorio `backend/src/repositories/links.ts` con `putLink` (`TransactWriteCommand` para escribir `TENANT#t / LINK#code` y `LINK#code / META` atómicamente), `listLinksByMessage`, `listLinksByGoal`, `setLinkActive` y `updateLinkTarget`.
  - Servicio `backend/src/services/links.ts` con `syncMessageLinks`, `listMessageLinks`, `buildLinkUrl`, `assertMessageHasNoLinks` y `propagateGoalTarget`.
  - Integración en `backend/src/services/messages.ts` (sincronización automática al crear/editar y bloqueo con 409 al borrar si tiene enlaces) y en `backend/src/services/goals.ts` (409 si cambia `type` de un objetivo en uso y propagación de `url` a sus enlaces).
  - Ruta `GET /v1/messages/:id/links` en `backend/src/routes/messages.ts` y variable de entorno `LINK_BASE_URL` en `backend/serverless.yml`.
- **Frontend**:
  - Tipos en `frontend/src/types/link.ts`, cliente HTTP `frontend/src/services/api/links.ts` y hook `frontend/src/hooks/useMessageLinks.ts`.
  - Componente genérico `frontend/src/components/ui/CopyButton.tsx` (reutilizando `useCopyToClipboard`).
  - Componentes `MessageLinksTable` y `MessageLinksDialog` en `frontend/src/components/messages/`, nueva acción «Enlaces» en `MessagesTable` e integración en `MessagesPage`.
- **Tests**:
  - Unitarios en `tests/backend/lib/ids.test.ts`, `tests/backend/services/links.test.ts`, `tests/backend/services/messages.test.ts`, `tests/backend/services/goals.test.ts`, `tests/backend/routes/messages.test.ts` y `tests/frontend/hooks/useMessageLinks.test.tsx`.
  - Integración en `tests/integration/links.test.ts` contra DynamoDB Local.

## Fuera de este punto

- Redirección pública `GET /r/{code}` y registro de clics/vistas previas (punto 6).
- Ingesta de eventos de la app y `sdk-web` (punto 7).
- Agregación de contadores y panel de métricas (puntos 8 y 9).
- Dominio propio para enlaces cortos (para después).

## Decisiones e invariantes que aplica

- **Un enlace por cada trío (mensaje, canal, objetivo)** y **atribución con un único parámetro `mt`**.
- **Invariante de URLs**: los enlaces de invitación de WhatsApp y Telegram no se modifican; a los enlaces de la app solo se les añade `mt`.
- **Tabla única de DynamoDB**: copia de búsqueda `LINK#code / META` y claves construidas solo en `lib/keys.ts`.
- **Invariante de `tenantId`**: sale siempre del JWT (`custom:tenantId`).
- **Enlaces automáticos e idempotentes**: las combinaciones quitadas se conservan con `active: false` y se reactivan si vuelven.
- **Borrado de mensaje con enlaces bloqueado con 409**.
- **Cambio de objetivo**: propaga `url` a sus enlaces; cambiar `type` en uso responde 409.
- **URL base de los enlaces cortos**: proviene de `LINK_BASE_URL`.

## Comprobación

- `npm run typecheck`
- `npm test`
- `npm run dev:db`, `npm run dev:api` y `npm run test:integration`
- `npm run build -w frontend`
- `cd backend && npx serverless package --stage dev`
- Prueba manual con `npm run dev`: crear un mensaje con 2 canales, un objetivo de grupo y uno de app, ver los 4 enlaces y copiarlos, quitar un canal para ver los inactivos e intentar borrar el mensaje viendo el 409.
