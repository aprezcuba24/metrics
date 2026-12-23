# Punto 6: Definir embudos

Plan corto del ítem 6 de [`OBJETIVOS.md`](OBJETIVOS.md).

## Parte de la historia que cubre

Quien mira el reporte de un objetivo app puede definir varios embudos: secuencias de nombres de evento, con un plazo. La plantilla de venta viene activa como ejemplo. Este punto guarda y edita las definiciones. Las cifras del embudo se calculan y se muestran en los puntos 7 y 8.

## Alcance

- `backend/src/types/funnel.ts`: tipo `Funnel`, esquemas de alta y edición, y la plantilla `sale` (`view_item`, `add_to_cart`, `begin_checkout`, `purchase`, plazo de 7 días).
- `backend/src/lib/keys.ts`: `FUNNEL#{goalId}#{funnelId}` en la partición del tenant. El prefijo no cuelga de `GOAL#`.
- `backend/src/repositories/funnels.ts`: listar, leer, guardar con condición, actualizar con la fecha leída y borrar los de un objetivo.
- `backend/src/services/funnels.ts`: mezcla la plantilla virtual con lo guardado. El límite de 5 cuenta la plantilla y los desactivados. La versión empieza en 1 y sube al cambiar pasos o plazo. Renombrar, activar o desactivar no la sube.
- Rutas en `backend/src/routes/goals.ts`: `GET` y `POST /v1/goals/:id/funnels`, y `PUT /v1/goals/:id/funnels/:funnelId` con `active`.
- Errores: 400 si los datos no son válidos; 404 si el objetivo o el embudo no existe en ese tenant; 409 si el objetivo no es app, se supera el límite o el embudo cambió desde que se leyó.
- Al borrar un objetivo se borran después sus embudos. Las reglas que permiten el borrado no cambian.
- Panel: tipos, API, `useGoalFunnels`, `GoalFunnelsCard` y `FunnelForm`. La tarjeta va en el reporte del objetivo app, tras «Eventos». Si falla la carga de embudos, el resto del reporte se sigue viendo.
- El formulario sugiere `view_item`, `add_to_cart`, `begin_checkout`, `purchase` y `share`, y los nombres que ya aparecen en el reporte. Admite nombres propios. Al cambiar pasos o plazo avisa de que empieza una versión nueva y no recalcula el pasado.
- Tests unitarios, de integración y del panel.

La plantilla se devuelve aunque no esté guardada. Se guarda al editarla o desactivarla, también en los objetivos app que ya existen. Pasos: de 2 a 8 nombres de 1 a 100 caracteres, sin repetir. No hay borrado de embudos.

## Fuera de este punto

- Avance por visitante, cambios en el agregador y elemento de origen (punto 7).
- Cifras, abandono y porcentajes (punto 8).
- Borrar embudos, historial de versiones y herramientas MCP de embudos.

## Decisiones e invariantes que aplica

- Un embudo solo lee nombres de eventos. No cambia cómo se ingieren ni cómo se agregan.
- Varios embudos: de 2 a 8 pasos, hasta 5 por objetivo, y un plazo de 1, 7 o 30 días. Por defecto, 7. Se pueden crear, editar y desactivar.
- Plantilla de venta: ver producto, carrito, iniciar compra y compra. Activa en cada objetivo app. No es el único embudo posible.
- Cambio de pasos: crea otra versión. No mezcla resultados ni recalcula el pasado.
- Las definiciones de embudo viven en la partición del tenant, junto al objetivo.
- Embudos genéricos: un embudo es una secuencia de nombres de evento. Puede mezclar `mt.event` y `mt.track`.
- WhatsApp y Telegram no reciben eventos de cliente.
- El `tenantId` del panel sale del JWT o de la clave de API. Nunca del cuerpo.
- `/v1/stats` y el resto de `/v1` salvo la ingesta exigen JWT o clave de API.

## Comprobación

- Plantilla sin guardar, editada y desactivada. Límite de 5. Pasos repetidos o fuera de rango. Cuándo sube la versión. 404 y 409. `listGoals` no devuelve embudos.
- Crear, editar, reordenar y desactivar en el panel. Un grupo no muestra la tarjeta. Un fallo de embudos no oculta el reporte.
- Integración: ciclo completo, aislamiento entre dos tenants y limpieza al borrar el objetivo.
- `npm run typecheck`
- `npm test`
- `npm run build -w frontend`
- `npm run test:integration` con DynamoDB local y la API en marcha (`npm run dev:db` y `npm run dev:api`)
- Revisión visual en escritorio y móvil con `npm run dev`
