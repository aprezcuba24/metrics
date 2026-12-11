# Punto 10: Producción

Plan corto del ítem 10 de [`METRICAS.md`](METRICAS.md).

## Parte de la historia que cubre

El panel, `mt.js` y los enlaces cortos quedan publicados en `dev` y `prod`. Los clics y las visitas que pasan por la URL pública llevan país e IP del cliente, y el panel se construye con Cognito.

## Alcance

- **Señales de borde (`backend/src/lib/edge.ts`)**:
  - Parser de `CloudFront-Viewer-Address` (IPv4 con puerto e IPv6 entre corchetes con puerto) y validación de la cabecera `x-mt-edge` frente a `EDGE_SECRET`.
  - Si `EDGE_SECRET` está definido y `x-mt-edge` no coincide, `country` queda en `unknown` y la IP se toma de `sourceIp` (nunca de las cabeceras de borde). Si `EDGE_SECRET` está vacío (stage `local`), se mantiene el comportamiento actual.
  - Uso en `backend/src/routes/redirect.ts` y `backend/src/routes/events.ts`.
- **Infraestructura de CDN y alojamiento (`backend/resources/cdn.yml` y `backend/serverless.yml`)**:
  - Bucket S3 privado `metrics-web-${aws:accountId}-${sls:stage}` con OAC para el panel y `mt.js`.
  - Distribución CloudFront por stage (`PriceClass_All`) con comportamientos `/r/*`, `/v1/*` y `/health` hacia la HTTP API (sin caché y sin reenviar `Host`, reenviando `Authorization`, `Content-Type`, `Origin`, `x-mt-key`, `User-Agent`, `CloudFront-Viewer-Country`, `CloudFront-Viewer-Address` y añadiendo `x-mt-edge`), y comportamiento por defecto hacia S3 con CloudFront Function que reescribe rutas del SPA a `/index.html`.
  - Secreto de borde (`AWS::SecretsManager::Secret`) compartido entre la Lambda y el origen de CloudFront.
  - Outputs `PublicBaseUrl`, `DistributionId` y `WebBucketName`.
  - `LINK_BASE_URL` en `backend/serverless.yml` a partir de `${param:linkBaseUrl}` para `dev` y `prod`, y bucket de despliegue `metrics-deploy-${aws:accountId}-${sls:stage}`.
- **Despliegue con GitHub Actions**:
  - `.github/workflows/deploy.yml`: Node 22, `npm ci`, `npm run typecheck`, `npm test`, `serverless deploy`, segunda pasada si `PublicBaseUrl` cambió, build de `frontend` (`VITE_AUTH_MODE=cognito`, `VITE_API_URL`, `VITE_USER_POOL_ID`, `VITE_USER_POOL_CLIENT_ID`) y de `sdk-web`, `s3 sync` del panel, subida de `mt.js` e invalidación de CloudFront.
  - Push a `main` despliega `dev` (environment `dev`); `workflow_dispatch` con stage `prod` despliega `prod` (environment `production`).
  - Plantilla de bootstrap OIDC de un solo uso en `backend/resources/github-oidc.yml`.
- **Panel y documentación**:
  - Snippet copiable de `mt.js` en `frontend/src/pages/HomePage.tsx` usando `VITE_API_URL` y `publicKey`.
  - Ejemplo de URL actualizado en `docs/metricas/contrato-eventos.md`.
  - Decisiones cerradas y cierre del punto 10 en `docs/metricas/METRICAS.md`.
- **Tests**:
  - Unitarios en `tests/backend/lib/edge.test.ts` y ampliación de `tests/backend/routes/redirect.test.ts` y `tests/backend/routes/events.test.ts`.

## Fuera de este punto

- Dominio propio y certificados ACM.
- WAF y alarmas.
- Varios usuarios por tenant y exportación.
- Ejecutar el despliegue real en AWS desde esta sesión (lo ejecuta GitHub Actions tras configurar el remoto y el rol OIDC).

## Decisiones e invariantes que aplica

- La IP nunca se guarda en claro; solo entra en el hash diario del visitante.
- En el panel el `tenantId` sigue saliendo del JWT de Cognito; en la ingesta sale de la clave pública.
- Facturación bajo demanda y stages `dev` y `prod`.
- Rutas finas, lógica compartida en `lib/` y páginas como envoltorios.

## Comprobación

- `npm run typecheck`
- `npm test`
- `cd backend && npx serverless package --stage dev`
- `cd backend && npx serverless package --stage prod`
