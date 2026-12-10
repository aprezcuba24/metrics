# Punto 1: Esqueleto

Plan corto del ítem 1 de [`METRICAS.md`](METRICAS.md).

## Parte de la historia que cubre

Prepara la base técnica del repositorio (`backend/`, `frontend/` y `sdk-web/`) sobre la que se construirán la autenticación, el panel, los enlaces y la captura de eventos en los puntos siguientes.

## Alcance

- Raíz del monorepo con npm workspaces (`package.json`, `tsconfig.base.json`, `.nvmrc`, `.gitignore`).
- `backend/`:
  - `serverless.yml` con Serverless v4, Node 22, esbuild integrado, HTTP API y la tabla DynamoDB `metrics-{stage}` (`PK`/`SK`, `PAY_PER_REQUEST`).
  - Helper `src/lib/http.ts` (`ok`, `error`) con tests en `tests/backend/lib/http.test.ts`.
  - Handler `src/handlers/health.ts` (`GET /health`) con tests en `tests/backend/handlers/health.test.ts`.
- `frontend/`:
  - Configuración mínima de Vite, React y TypeScript.
  - Componente genérico `src/components/ui/PageHeader.tsx` y página envoltorio `src/pages/HomePage.tsx`.
- `sdk-web/`:
  - `src/index.ts` vacío y script de build con esbuild a `dist/mt.js`.

## Fuera de este punto

- Despliegue real en AWS (se valida solo con `serverless package --stage dev`).
- Cognito, GSI, DynamoDB Streams, TTL, endpoints de negocio, S3 y CloudFront.
- Lógica del SDK web y pantallas funcionales del panel.

## Decisiones e invariantes que aplica

- **Dónde vive**: `backend/` (Serverless v4, TypeScript, esbuild, Node 22), `frontend/` (Vite, React, TypeScript) y `sdk-web/` sin dependencias.
- **Tabla única de DynamoDB**: `metrics-{stage}` con facturación bajo demanda (`PAY_PER_REQUEST`).
- **HTTP API (API Gateway v2)** y stages `dev` y `prod`.
- **Capas finas, helpers compartidos y UI genérica**: `lib/http.ts` centraliza las respuestas del backend; `HomePage` es un envoltorio que usa el componente genérico `PageHeader`.

## Comprobación

- `npm install`
- `npm run typecheck`
- `npm test`
- `npm run build`
- `cd backend && npx serverless package --stage dev` (genera `.serverless/` con la tabla `MetricsTable` y la HTTP API en la plantilla de CloudFormation)
- `npm run dev -w frontend` (arranca Vite y sirve la página)
