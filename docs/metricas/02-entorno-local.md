# Punto 2: Entorno local

Plan corto del ítem 2 de [`METRICAS.md`](METRICAS.md).

## Parte de la historia que cubre

Permite ejecutar y probar en local la API, la tabla de DynamoDB y el panel sin desplegar a AWS, acelerando el desarrollo de todos los puntos siguientes.

## Alcance

- `docker-compose.yml` en la raíz con `amazon/dynamodb-local` en el puerto `8000` y volumen persistente.
- Extracción de la definición de la tabla `MetricsTable` a `backend/resources/dynamodb.yml`, referenciada desde `backend/serverless.yml`.
- Configuración de `serverless-offline` en `backend/serverless.yml` (`httpPort: 3000`, `ignoreJWTSignature` solo en el stage `local`, `TABLE_NAME: metrics-${sls:stage}` y `DYNAMODB_ENDPOINT`).
- Cliente compartido `backend/src/lib/dynamo.ts` (`DynamoDBDocumentClient` con soporte para `DYNAMODB_ENDPOINT`).
- Script `backend/scripts/create-local-table.ts` que lee `backend/resources/dynamodb.yml` y crea la tabla `metrics-local` si no existe.
- Scripts en el `package.json` raíz (`dev:db`, `dev:api`, `dev:web`, `dev`, `test:integration`) y `frontend/.env.development` con `VITE_API_URL=http://localhost:3000`.
- Tests de integración en `tests/integration/` con su propia configuración de Vitest (`vitest.integration.config.ts`) para `lib/dynamo` contra DynamoDB Local y `GET /health` contra `serverless-offline`.

## Fuera de este punto

- Cognito real o emulado y script de generación de JWT falso (se abordan en el punto 3).
- Simulación de DynamoDB Streams (se decide en el punto 8).
- Emulación de S3 o CloudFront (en local se usan Vite y esbuild).

## Decisiones e invariantes que aplica

- **Entorno local con `serverless-offline` y DynamoDB Local**: reutiliza los handlers y `serverless.yml` reales sin cuenta ni coste en AWS.
- **JWT sin verificar en el stage `local`**: el `tenantId` sigue saliendo del token, manteniendo el invariante.
- **Tabla única de DynamoDB**: la misma definición de `MetricsTable` se comparte entre el despliegue y el script local.
- **Capas finas y helpers compartidos**: `backend/src/lib/dynamo.ts` es el único punto donde se crea el cliente de DynamoDB.

## Comprobación

- `npm install`
- `npm run typecheck`
- `npm test`
- `npm run dev:db` y `npm run dev:api`, comprobando que `curl http://localhost:3000/health` responde `{"status":"ok","stage":"local"}`
- `npm run test:integration`
- `cd backend && npx serverless package --stage dev`
