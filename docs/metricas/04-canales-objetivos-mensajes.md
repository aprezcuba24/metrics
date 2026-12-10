# Punto 4: Canales, objetivos y mensajes

Plan corto del ítem 4 de [`METRICAS.md`](METRICAS.md).

## Parte de la historia que cubre

Permite que cada organización (tenant) cree, consulte, edite y elimine sus canales de publicación, sus objetivos y los mensajes que publica (asociando cada mensaje a uno o varios canales y a uno o varios objetivos) desde la API y desde el panel.

## Alcance

- **Backend**:
  - Dependencia `zod` en `backend/` y helpers compartidos: claves de `CHANNEL#`, `GOAL#` y `MSG#` en `src/lib/keys.ts`, `newEntityId()` en `src/lib/ids.ts`, y `parseBody(event, schema)`, `notFound()` y `conflict()` en `src/lib/http.ts`.
  - Tipos y esquemas de validación en `src/types/{channel,goal,message}.ts`.
  - Repositorios en `src/repositories/{channels,goals,messages}.ts` (`put`, `get`, `list`, `update`, `delete`).
  - Servicios en `src/services/{channels,goals,messages}.ts` con 404 si no existe, validación de existencia de `channelIds` y `goalIds` al crear/editar mensajes (400 si alguno no pertenece al tenant) y borrado bloqueado con 409 si algún mensaje referencia al canal u objetivo.
  - Handlers finos en `src/handlers/{channels,goals,messages}.ts` despachando por `routeKey` y leyendo `tenantId` del JWT.
  - Rutas `GET/POST /v1/{channels,goals,messages}` y `GET/PUT/DELETE /v1/{channels,goals,messages}/{id}` con autorizador `cognitoJwt` y permisos IAM `dynamodb:Query`, `dynamodb:UpdateItem` y `dynamodb:DeleteItem` en `backend/serverless.yml`.
- **Frontend**:
  - Componentes `shadcn/ui`: `table`, `dialog`, `alert-dialog`, `select`, `textarea`, `checkbox` y `badge`.
  - Componentes genéricos en `src/components/ui/`: `DataTable`, `EmptyState` y `ConfirmDialog` (mostrando errores como 409 con `FormError`).
  - Tipos en `src/types/{channel,goal,message}.ts`, clientes HTTP en `src/services/api/{channels,goals,messages}.ts`, hook genérico `useCrud<T>` y hooks `useChannels`, `useGoals` y `useMessages`.
  - Formularios y tablas de dominio en `src/components/{channels,goals,messages}/`, páginas envoltorio `ChannelsPage`, `GoalsPage` y `MessagesPage`, rutas en `src/App.tsx` y activación en `src/config/navigation.ts`.
- **Tests**:
  - Unitarios en `tests/backend/lib/http.test.ts`, `tests/backend/services/{channels,goals,messages}.test.ts`, `tests/backend/handlers/{channels,goals,messages}.test.ts` y `tests/frontend/hooks/useCrud.test.tsx`.
  - Integración en `tests/integration/crud.test.ts` cubriendo el flujo CRUD completo y el aislamiento entre dos tenants.

## Fuera de este punto

- Generación de enlaces y pantalla para copiarlos (punto 5).
- Edición de orígenes permitidos (punto 7).
- Estadísticas por mensaje, canal u objetivo (puntos 8 y 9).

## Decisiones e invariantes que aplica

- **Invariante de `tenantId`**: sale siempre del JWT (`custom:tenantId`), nunca del cuerpo de la petición.
- **Tabla única de DynamoDB**: toda clave de partición empieza por `TENANT#t` y las claves se construyen solo en `lib/keys.ts`.
- **Capas finas, helpers compartidos y UI genérica**: handlers finos, lógica en servicios y hooks, páginas como envoltorios.
- **Los canales se eligen en el mensaje**: `channelIds` y `goalIds` se guardan en el mensaje.
- **Borrado bloqueado con 409** si un mensaje usa el canal u objetivo.
- **Validación con zod en el backend**.

## Comprobación

- `npm run typecheck`
- `npm test`
- `npm run dev:db`, `npm run dev:api` y `npm run test:integration`
- `npm run build -w frontend`
- `cd backend && npx serverless package --stage dev`
- Prueba manual con `npm run dev`: crear canales y objetivos, crear y editar un mensaje con varios de cada uno, e intentar borrar un canal en uso viendo el aviso 409.
