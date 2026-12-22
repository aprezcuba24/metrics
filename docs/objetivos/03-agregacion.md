# Punto 3: Agregación

Plan corto del ítem 3 de [`OBJETIVOS.md`](OBJETIVOS.md).

## Parte de la historia que cubre

Cada evento de un sitio o una apk, con nombre libre y, si aplica, el producto o el artículo, queda contado en el objetivo. Una conversión sin mensaje también cuenta. Un evento cuenta aunque no forme parte de ningún embudo.

## Alcance

- `backend/src/lib/keys.ts`: partición `TENANT#{id}#SITE#{siteKey}`. Contador diario de evento `STATS#ED#{day}#{type}#{name}` y de elemento `STATS#ID#{day}#{type}#{name}#{itemHash}`. El hash es SHA-256 del tipo y del id (o del nombre, si no hay id).
- `backend/src/types/stats.ts`: `AggregatableGoalEvent` y `GoalDayIncrement`.
- `backend/src/services/aggregate.ts`: `buildGoalDayIncrement` y `aggregateGoalEvent`. Día UTC. Sin `siteKey`, `unknown`. Sin `name`, nombre vacío. El elemento entra solo si trae `id` o `name`.
- `backend/src/repositories/stats.ts`: `applyGoalEvent` marca `aggregatedAt`, suma `count` y `value` en el evento y, si hay, en el elemento. `item.name` guarda el último nombre recibido. Reintenta `TransactionConflict` unas pocas veces con espera corta.
- `backend/src/handlers/aggregate.ts` y `backend/serverless.yml`: enrutar `EVENT#` y añadirlo al filtro del Stream. `local-streams.ts` sigue `isAggregatableSk`.
- Tests unitarios de claves, incremento, handler y reintento, y de integración de idempotencia y conversión atribuida.

## Fuera de este punto

- `GET /v1/stats/goals/:id`, panel y embudos.
- Visitantes únicos por evento y desglose por `method`.
- Contar los `EVENT#` guardados antes de este punto.
- Rehacer contadores de mensajes y de páginas.

## Decisiones e invariantes que aplica

- Los contadores y el avance del embudo los escribe solo el agregador.
- Un evento se guarda y se cuenta aunque no pertenezca a ningún embudo.
- `mt.event` no suma conversiones. `mt.track` sí sigue sumándolas. Una conversión atribuida genera `CONV#` y `EVENT#`: cada uno suma en sus propios contadores.
- Dos objetivos web con el mismo origen comparten datos, porque el agregado es por `siteKey`.
- Los contadores viejos de mensajes y de páginas no se rehacen.
- El histórico no se reprocesa.
- Un recorrido de embudo no se calcula en este punto.

## Comprobación

- Claves, hash estable y sin ambigüedad, incremento con y sin elemento, evento frente a conversión, sin nombre, sin `siteKey`, enrutado del handler y reintento por conflicto.
- Integración: reenviar el mismo lote no duplica; una conversión atribuida suma una vez en el mensaje y una en el objetivo.
- `npm run typecheck`
- `npm test -- tests/backend/lib/keys.test.ts tests/backend/services/aggregate.test.ts tests/backend/handlers/aggregate.test.ts`
- `npm run test:integration` con DynamoDB local en marcha
