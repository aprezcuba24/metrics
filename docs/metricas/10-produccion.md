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
  - Outputs `PublicBaseUrl`, `DistributionDomainName`, `DistributionId` y `WebBucketName`.
  - Dominio propio solo en `prod` (`r.vendelo360.app`): certificado ACM (DNS), alias CloudFront y `PublicBaseUrl` = `https://r.vendelo360.app` vía `custom.publicDomain` y la condición `HasCustomDomain`. En `dev` se sigue usando el hostname `*.cloudfront.net`.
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

- WAF y alarmas.
- Varios usuarios por tenant y exportación.
- Dominio personalizado en `dev` y automatización de DNS vía API de Cloudflare.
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

## Configuración de GitHub Actions y AWS

Pasos necesarios antes del primer despliegue con [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml).

### 1. Crear el rol OIDC en AWS (una sola vez)

Con credenciales de AWS con permisos de administrador en la cuenta destino, despliega [`backend/resources/github-oidc.yml`](../../backend/resources/github-oidc.yml) en `us-east-1`:

```bash
aws cloudformation deploy \
  --region us-east-1 \
  --stack-name metrics-github-oidc \
  --template-file backend/resources/github-oidc.yml \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides GitHubRepo=TU_OWNER/TU_REPO GitHubRepoIdentity=TU_OWNER@OWNER_ID/TU_REPO@REPO_ID
```

Para obtener `GitHubRepoIdentity` con los IDs reales del repositorio:

```bash
gh api repos/TU_OWNER/TU_REPO --jq '"\(.owner.login)@\(.owner.id)/\(.name)@\(.id)"'
```

Para `aprezcuba24/metrics` el resultado es `aprezcuba24@1106566/metrics@1492061889`.
```

Si la cuenta de AWS ya tiene el proveedor OIDC `token.actions.githubusercontent.com`, añade `CreateOidcProvider=false` a `--parameter-overrides`.

Obtén el ARN del rol creado:

```bash
aws cloudformation describe-stacks \
  --region us-east-1 \
  --stack-name metrics-github-oidc \
  --query "Stacks[0].Outputs[?OutputKey=='DeployRoleArn'].OutputValue" \
  --output text
```

### 2. Configurar Environments, Variables y Secrets en GitHub

En el repositorio de GitHub, ve a **Settings → Environments** y crea dos environments:

- `dev`
- `production` (recomendado: activar **Required reviewers** para exigir aprobación manual antes de desplegar a `prod`)

En **cada uno** de los dos environments (`dev` y `production`), añade:

- **Variable** (`Environment variables`):
  - `AWS_ROLE_ARN`: el ARN del rol obtenido en el paso 1 (por ejemplo, `arn:aws:iam::123456789012:role/metrics-github-actions-deploy`).
- **Secret** (`Environment secrets`, o como **Repository secret** en **Settings → Secrets and variables → Actions**):
  - `SERVERLESS_ACCESS_KEY`: clave de acceso de Serverless Framework v4 (generada en `app.serverless.com`), necesaria para ejecutar `npx serverless deploy` en CI.

### 3. Ejecutar los despliegues

- **`dev`**: se despliega automáticamente con cada `push` a `main` (o manualmente desde **Actions → Deploy → Run workflow** seleccionando `dev`).
- **`prod`**: se despliega manualmente desde **Actions → Deploy → Run workflow** seleccionando `prod`.

En el primer despliegue de cada stage el workflow ejecuta `serverless deploy` dos veces automáticamente para inyectar en `LINK_BASE_URL` la URL pública de CloudFront (`PublicBaseUrl`) recién creada.

#### Obtener la URL pública desplegada

Panel, API, `/r/{code}` y `/mt.js` comparten el output `PublicBaseUrl` del stack (`metrics-dev` o `metrics-prod`):

```bash
aws cloudformation describe-stacks \
  --region us-east-1 \
  --stack-name metrics-dev \
  --query "Stacks[0].Outputs[?OutputKey=='PublicBaseUrl'].OutputValue" \
  --output text
```

Para `prod`, sustituye `metrics-dev` por `metrics-prod`. En `prod`, `PublicBaseUrl` es `https://r.vendelo360.app` (no el hostname `*.cloudfront.net`). También puede consultarse en AWS en **CloudFormation → `metrics-<stage>` → Outputs**.

### 4. Dominio `r.vendelo360.app` en prod (Cloudflare → CloudFront)

El stack de `prod` crea el certificado ACM en `us-east-1`, lo asocia como alias de CloudFront y fija `PublicBaseUrl` a `https://r.vendelo360.app`. Cloudflare solo gestiona DNS; el proxy debe ir **desactivado** (nube gris).

Orden crítico: el despliegue de CloudFormation **espera** a que ACM valide el dominio por DNS.

1. Despliega **prod** desde **Actions → Deploy → Run workflow** (stage `prod`). El stack se queda creando `MetricsCertificate` hasta que exista el CNAME de validación.
2. En ACM (`us-east-1`) o en los eventos del stack `metrics-prod`, copia el CNAME de validación (`_xxx.r.vendelo360.app` → `_yyy.acm-validations.aws.`).
3. En Cloudflare → DNS, crea ese CNAME con **Proxy off**.
4. Espera a que el certificado pase a Issued y el workflow termine. Anota el output `DistributionDomainName` (por ejemplo `dxxxx.cloudfront.net`):

```bash
aws cloudformation describe-stacks \
  --region us-east-1 \
  --stack-name metrics-prod \
  --query "Stacks[0].Outputs[?OutputKey=='DistributionDomainName'].OutputValue" \
  --output text
```

5. En Cloudflare, CNAME de tráfico: nombre `r` → valor `dxxxx.cloudfront.net`, otra vez con **Proxy off** (el proxy naranja rompe el certificado ACM y el `Host` de CloudFront).
6. Comprueba: `https://r.vendelo360.app/health`, el panel, un `/r/{code}` y el snippet de `mt.js`.

Si el rol OIDC se creó antes de añadir `acm:*` a [`backend/resources/github-oidc.yml`](../../backend/resources/github-oidc.yml), vuelve a desplegar ese stack de bootstrap para que el deploy de prod pueda gestionar el certificado.

### 5. Solución de problemas: `Not authorized to perform sts:AssumeRoleWithWebIdentity`

Si el paso **Configurar credenciales AWS por OIDC** falla con `Error: Could not assume role with OIDC: Not authorized to perform sts:AssumeRoleWithWebIdentity`, la política de confianza del rol rechazó el token OIDC. Comprueba estos puntos:

1. **Mayúsculas y minúsculas en `GitHubRepo`**: el claim `sub` que emite GitHub distingue mayúsculas y minúsculas (`owner/Repo` no coincide con `owner/repo`). Vuelve a ejecutar `aws cloudformation deploy` con el nombre exacto del repositorio en GitHub.
2. **Formato del `sub` (identidad inmutable)**: el repo tiene `use_immutable_subject: true` (comprobado con `gh api repos/<owner>/<repo>/actions/oidc/customization/sub`). Entonces el `sub` ya no usa el nombre sino los IDs: `repo:aprezcuba24@1106566/metrics@1492061889:environment:dev`. Una condición con `repo:<owner>/<repo>:*` no coincide. La plantilla acepta ambos formatos (`GitHubRepo` y `GitHubRepoIdentity`). Si cambias de repositorio u organización, recalcula `GitHubRepoIdentity` con el comando de la sección 1 y vuelve a desplegar el stack.
3. **Variable `AWS_ROLE_ARN` y cuenta**: verifica que `AWS_ROLE_ARN` en los environments `dev` y `production` apunta exactamente al ARN devuelto por `metrics-github-oidc` y no a otro rol o cuenta.
4. **Proveedor OIDC existente**: si la cuenta ya tenía `token.actions.githubusercontent.com`, asegúrate de haber desplegado el stack con `CreateOidcProvider=false` y que el proveedor incluye `sts.amazonaws.com` en su lista de audiencias (`ClientIdList`).
5. **Permisos del workflow**: el workflow debe mantener `permissions: { id-token: write, contents: read }` sin sobreescribir `permissions` dentro del job `deploy`.
