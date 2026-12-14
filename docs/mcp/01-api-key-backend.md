# 1. Clave de API en el backend

## Qué parte de la historia cubre

El desarrollador puede crear, listar y revocar claves de API desde la sesión del panel, y el MCP puede autenticarse con `x-mt-api-key` sin contraseña.

## Alcance

- Tipos, generador, hash y claves DynamoDB (`APIKEY#`).
- Repositorio y servicio de claves (máximo 10, transacción en alta y revocación).
- Rutas `POST/GET/DELETE /v1/api-keys` solo con JWT.
- Middleware: `x-mt-api-key` o JWT (local sin firma; `dev`/`prod` con `aws-jwt-verify`).
- Quitar el autorizador `cognitoJwt` de `/v1/{proxy+}`.
- `COGNITO_USER_POOL_ID` y `COGNITO_CLIENT_ID` en el entorno de la Lambda.
- Cabecera `x-mt-api-key` en CORS y en CloudFront.
- Tests de backend.

## Fuera de este punto

- UI del panel.
- Paquete `mcp/`.
- `configure_site`.

## Decisiones e invariantes que aplica

- Clave de API distinta de la clave pública; no autoriza `/v1/events` ni gestión de claves.
- El secreto en claro no se persiste; solo el hash.
- El autorizador JWT sale de `/v1/{proxy+}`; la Lambda verifica la firma en `dev`/`prod`.
- El `tenantId` nunca sale del cuerpo.

## Comprobación

```bash
npm test -- tests/backend
npm run typecheck -w backend
```
