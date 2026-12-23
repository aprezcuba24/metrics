# Punto 7: Calcular embudos

Plan corto del ítem 7 de [`OBJETIVOS.md`](OBJETIVOS.md).

## Parte de la historia que cubre

Cada evento que coincide con un paso de un embudo activo hace avanzar el recorrido del visitante. Quedan guardados, por día de inicio, cuántos recorridos llegan a cada paso y qué elemento inició los que se completan. Un evento sigue contando aunque no forme parte de ningún embudo. Las cifras, el abandono y el panel son el punto 8.

## Alcance

- `docs/objetivos/OBJETIVOS.md`: decisión del recorrido por persona y plazo, y el glosario de «Recorrido».
- `backend/src/lib/keys.ts`: recorrido `JOURNEY#{goalId}#{funnelId}#{version}` en la partición del visitante. Contadores `STATS#FD#{funnelId}#{version}#{day}` y `STATS#FI#{funnelId}#{version}#{day}#{itemHash}` en `TENANT#{id}#GOAL#{goalId}`.
- `backend/src/services/funnels.ts`: embudos activos de los objetivos app cuyo `goalSiteKeys` incluye el `siteKey` del evento. La plantilla de venta cuenta aunque no esté guardada. Las definiciones se leen una vez por lote.
- `backend/src/services/funnelProgress.ts`: avance puro. Solo el primer paso abre un recorrido. Un paso posterior da por superados los anteriores. Un paso repetido o anterior no suma. El plazo se mide con el `ts`. El elemento de origen es el primero que aparece en un paso del recorrido. Al vencer el plazo, el siguiente primer paso abre otro recorrido. Completar no reinicia.
- `backend/src/repositories/stats.ts` y `backend/src/services/aggregate.ts`: lectura consistente del recorrido y escritura en la misma transacción que marca `aggregatedAt`. El recorrido lleva una revisión; si cambió, se relee y se recalcula. Caduca a los 90 días. Un reintento no duplica.
- `backend/src/handlers/aggregate.ts`: si falla un `EVENT#`, los siguientes del mismo visitante en ese lote también se devuelven como fallidos. `JOURNEY#` no entra en el filtro del Stream: `serverless.yml` y `local-streams.ts` no cambian.
- Tests unitarios de claves, avance, embudos del sitio, agregación, repositorio y handler, y de integración del recorrido de venta.

Reglas de los contadores:

- Cada paso superado suma 1 en el día UTC en que empezó el recorrido. Los índices van de 0 al último paso.
- Un recorrido completado con elemento de origen suma 1 en ese elemento, en el mismo día. Sin elemento, los pasos cuentan igual y no hay fila de elemento.
- Al cambiar de versión, los recorridos a medias de la anterior dejan de avanzar. Los contadores de la versión nueva empiezan en cero.
- Un evento sin nombre, sin sitio o que no es paso de ningún embudo sigue el camino actual de agregación.
- Una transacción admite 100 escrituras y caben 32 embudos afectados por un evento. Los que excedan se omiten con un aviso en el log y el evento cuenta igual.
- Un paso que se procesa antes que el primer paso no se recupera, aunque su `ts` sea posterior.

## Fuera de este punto

- API de lectura, porcentajes, abandono y panel (punto 8).
- Recalcular eventos anteriores al despliegue.
- Cambios en la ingesta, el SDK o las definiciones de embudo.

## Decisiones e invariantes que aplica

- Los contadores y el avance del embudo los escribe solo el agregador.
- Un evento se guarda y se cuenta aunque no pertenezca a ningún embudo.
- Un embudo solo lee nombres de eventos. No cambia cómo se ingieren ni cómo se agregan.
- Qué cuenta el embudo: recorridos que empiezan en el primer paso. Un paso posterior da por superados los anteriores.
- Elemento de origen: el primer elemento visto en el recorrido, aunque el último paso hable de otro.
- Fecha del embudo: el recorrido entra en el día en que empezó.
- Recorrido por plazo: cada persona cuenta como máximo un recorrido por versión y plazo. Al vencer, el siguiente primer paso abre otro. Completar no reinicia.
- Cambio de pasos: crea otra versión. No mezcla resultados ni recalcula el pasado.
- Un paso se reconoce por su nombre, venga de `mt.event` o de `mt.track`.
- Dos objetivos web con el mismo origen comparten datos: un evento de ese origen avanza los embudos de ambos.
- El histórico no se reprocesa.
- El TTL de eventos crudos sigue en 90 días.

## Comprobación

- Avance: orden normal, salto de pasos, repetidos, compra sin inicio, plazo justo y vencido, segundo recorrido, cruce de día y elemento que aparece en un paso posterior.
- Agregación: plantilla virtual, embudo desactivado, versión nueva, origen compartido, conflicto de revisión y orden tras un fallo.
- Integración: recorrido completo de venta, reenvío del lote sin duplicar, evento fuera del embudo contado y aislamiento entre dos tenants.
- `npm run typecheck`
- `npm test`
- `npm run test:integration` con DynamoDB local y la API en marcha (`npm run dev:db` y `npm run dev:api`)
