# Punto 3: Autenticación multi-tenant

Plan corto del ítem 3 de [`METRICAS.md`](METRICAS.md).

## Parte de la historia que cubre

Permite que cada organización (tenant) se registre, confirme su cuenta e inicie sesión en el panel con aislamiento lógico por `tenantId`, y obtenga su clave pública de integración.

## Alcance

- `backend/resources/cognito.yml` con `UserPool` (email como username, verificación automática, atributo personalizado `tenantId`) y `UserPoolClient` (sin secreto, `ALLOW_USER_SRP_AUTH`, `ALLOW_REFRESH_TOKEN_AUTH`, `WriteAttributes` sin `custom:tenantId`).
- Configuración en `backend/serverless.yml`: autorizador `httpApi.authorizers.cognitoJwt` por stage (`dev`/`prod` apuntando al User Pool y `local` con `local-issuer`/`local-client`), función `postConfirmation`, permisos IAM (`dynamodb:PutItem`, `dynamodb:GetItem`, `cognito-idp:AdminUpdateUserAttributes`), función `localAuth` (`POST /local/auth`) solo en el stage `local`, y outputs `UserPoolId` y `UserPoolClientId`.
- Capas de backend:
  - `src/lib/keys.ts`, `src/lib/ids.ts`, `src/lib/auth.ts`, `src/lib/localJwt.ts` y `withErrors`/`HttpError` en `src/lib/http.ts`.
  - `src/types/tenant.ts`, `src/repositories/tenants.ts`, `src/services/tenants.ts` y `src/services/cognito.ts`.
  - Handlers finos: `src/handlers/postConfirmation.ts`, `src/handlers/settings.ts` (`GET /v1/settings`) y `src/handlers/localAuth.ts` (`POST /local/auth`).
- Frontend:
  - `AuthAdapter` en `src/services/auth/` con dos implementaciones (`cognitoAuth.ts` con `aws-amplify/auth` y `localAuth.ts` contra `POST /local/auth`), seleccionadas según `VITE_AUTH_MODE`.
  - Cliente HTTP `src/services/api/client.ts` (`apiFetch` con `Authorization: Bearer <idToken>`) y `src/services/api/settings.ts`.
  - Hooks `useAuth` (con contexto) y `useSettings`.
  - Componentes genéricos en `src/components/ui/` (`Button`, `Input`, `Card`, `FormError`) y de dominio en `src/components/auth/` (`LoginForm`, `SignUpForm`, `ConfirmForm`).
  - Páginas envoltorio (`LoginPage`, `SignUpPage`, `ConfirmPage`, `HomePage`) y rutas protegidas en `App.tsx`.
- Tests unitarios en `tests/backend/` y `tests/frontend/`, y test de integración en `tests/integration/auth.test.ts`.

## Fuera de este punto

- CRUD de canales, objetivos y mensajes (punto 4).
- Edición de orígenes permitidos y búsqueda de tenant por clave pública (punto 7).
- Múltiples usuarios por tenant y roles (fuera de estas fases).

## Decisiones e invariantes que aplica

- **Multi-tenant con Cognito**: el trigger `PostConfirmation` crea el tenant y asigna `custom:tenantId`.
- **Invariante de `tenantId`**: en el panel sale siempre del JWT (`custom:tenantId`), nunca del cuerpo de la petición.
- **ID token en el autorizador JWT**: el access token de Cognito no incluye atributos personalizados, así que se envía el ID token.
- **HTTP API (API Gateway v2) con autorizador JWT**.
- **JWT sin verificar y modo falso en el stage `local`**: `localAuth` reutiliza `services/tenants` y emite un JWT sin firmar con `custom:tenantId`.
- **Capas finas, helpers compartidos y UI genérica**: claves solo en `lib/keys.ts`, handlers sin lógica de negocio, páginas como envoltorios.

## Comprobación

- `npm run typecheck`
- `npm test`
- `npm run dev:db`, `npm run dev:api` y `npm run test:integration`
- `cd backend && npx serverless package --stage dev`
- Prueba manual en local: registrarse en el panel, iniciar sesión y ver email, `tenantId` y clave pública.
