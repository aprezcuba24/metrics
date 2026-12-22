# Contrato HTTP de eventos (`POST /v1/events`)

Este documento describe cómo integrar una aplicación (web o móvil) con la ingesta de eventos de visitas, entradas, acciones y conversiones.

## Endpoint y cabeceras

- **URL**: `POST {API_URL}/v1/events`
- **Cabeceras**:
  - `Content-Type: application/json`
  - `x-mt-key: <publicKey>` (obligatoria; visible en la pantalla de Inicio del panel)
  - `Origin`: en navegadores la envía automáticamente el cliente y debe estar incluida en los **Orígenes permitidos** del tenant. Las apps móviles no envían `Origin` y se aceptan siempre que la clave pública sea válida.

## Cuerpo de la petición

### 1. Evento de visita (`visit`)

Se envía cuando la app se abre desde un enlace que incluye el parámetro de consulta `mt` (por ejemplo, `https://miapp.com?mt=abc123` o `miapp://home?mt=abc123`).

```json
{
  "type": "visit",
  "code": "abc123",
  "visitorId": "550e8400-e29b-41d4-a716-446655440000",
  "path": "/producto/arroz-1kg?variante=500g",
  "ts": "2026-12-09T15:30:00.000Z"
}
```

- `path` es opcional: ruta interna por la que entró el visitante (pathname y query, **sin** el parámetro `mt` ni el dominio; debe empezar por `/`). El servidor elimina `mt` si llega, descarta el hash y trunca a 200 caracteres. Se muestra en las métricas del mensaje (tarjeta "Páginas de entrada", por canal).

### 2. Evento de entrada (`entry`)

Se envía **una vez por sesión**, venga o no el visitante de un enlace con `mt`. Alimenta el ranking "Páginas más visitadas" del Dashboard (primera página de cada sesión, agregada por día en UTC y por sitio).

```json
{
  "type": "entry",
  "visitorId": "550e8400-e29b-41d4-a716-446655440000",
  "path": "/producto/arroz-1kg",
  "viaMessage": false,
  "referrer": "https://www.google.com/",
  "site": "550e8400-e29b-41d4-a716-446655440001",
  "ts": "2026-12-09T15:30:00.000Z"
}
```

- `path` es obligatorio (mismas reglas de normalización que en `visit`). Si no es una ruta válida, el evento se acepta (202) pero se descarta.
- `viaMessage` indica si la sesión llegó con `?mt=`; por defecto `false`.
- `referrer` es opcional. En web, `mt.js` envía `document.referrer`. El servidor lo usa para clasificar la fuente (Google orgánico, IA, otro, directo) y **no lo guarda**.
- `site` es opcional y aplica a clientes **sin** cabecera `Origin` (apps nativas) y a una WebView cuyo `Origin` es un contenedor local (`http://localhost`, `https://localhost` o `https://appassets.androidplatform.net`): debe ser el **id del objetivo** `type: app` de ese tenant. Si la petición trae cualquier otro `Origin`, el servidor ignora `site` y resuelve el sitio con ese origen. Si no hay `Origin` ni `site`, la entrada se acepta y queda en «Sin sitio». El `Origin` de la WebView, si se envía, debe figurar en los orígenes permitidos. `file://` y `capacitor://` no se pueden registrar: esas apps deben enviar desde código nativo, sin `Origin`.
- En apps móviles, envíalo al abrir la app (o al iniciar una sesión nueva) con la ruta del deep link (`uri.path` + query sin `mt`), o `/` si no hay, y con `site` igual al id del objetivo app.
- `mt.js` lo envía automáticamente y lo deduplica por sesión (no envía `site`).

### 3. Evento de conversión (`conversion`)

Se envía cuando el visitante completa una acción relevante (registro, compra, etc.). No necesita `code`: el servidor lo atribuye al último `code` registrado para ese `visitorId` (último toque). Si hay atribución, la conversión sigue contando en las métricas del mensaje. Si no hay atribución, no se crea esa métrica de mensaje y el evento sí queda guardado en el objetivo.

Una compra se envía **solo** como `conversion`. Si también se envía como `event`, son dos eventos distintos y ambos se guardan.

```json
{
  "type": "conversion",
  "visitorId": "550e8400-e29b-41d4-a716-446655440000",
  "name": "purchase",
  "value": 24.5,
  "site": "550e8400-e29b-41d4-a716-446655440001",
  "item": { "id": "arroz-1kg", "type": "product", "name": "Arroz 1 kg" },
  "method": "card",
  "orderId": "ord-1001",
  "ts": "2026-12-09T15:35:00.000Z"
}
```

- `ts` es opcional (ISO 8601 con zona horaria); si se omite, el servidor usa su hora actual.
- `name` y `value` son opcionales.
- `site` sigue la misma regla que en `entry`. Si no hay sitio y la conversión está atribuida, se usa el objetivo del mensaje. Si no hay sitio ni atribución, queda en «Sin sitio». Si `site` viene y no es un objetivo app del tenant, responde 400.
- `item.id`, `item.type` y `item.name` son opcionales. Identifican el producto o el artículo. No se envían datos personales.
- `method` es opcional (por ejemplo, el medio de pago o de compartir).
- `orderId` es opcional. Evita guardar dos veces la misma compra del mismo sitio, tipo y nombre. Un reenvío responde 202 y no escribe nada, tampoco una segunda conversión de mensaje.
- `value` se guarda tal cual. Cada objetivo usa una sola moneda.

### 4. Evento de objetivo (`event`)

Se envía cuando ocurre una acción en el sitio o la apk, llegue o no el visitante por un mensaje. No suma conversiones. No hace falta declararlo como paso de un embudo.

```json
{
  "type": "event",
  "visitorId": "550e8400-e29b-41d4-a716-446655440000",
  "name": "share",
  "site": "550e8400-e29b-41d4-a716-446655440001",
  "item": { "id": "arroz-1kg", "type": "product", "name": "Arroz 1 kg" },
  "method": "whatsapp",
  "ts": "2026-12-09T15:32:00.000Z"
}
```

- `name` es obligatorio (hasta 100 caracteres). Nombres recomendados: `view_item`, `add_to_cart`, `begin_checkout`, `purchase` y `share`. También se admiten nombres propios.
- `site`, `item`, `method`, `orderId` y `ts` siguen las mismas reglas que en `conversion`.
- Un `event` con `name: "purchase"` no sustituye a la conversión: la compra se envía como `conversion`.

## Códigos de respuesta

| Código | Significado |
| --- | --- |
| `202` | Evento aceptado. Incluye conversiones sin atribución previa (se guardan en el objetivo y no en el mensaje) y compras repetidas con el mismo `orderId` (no se vuelven a escribir). |
| `400` | JSON inválido o campos fuera de esquema (por ejemplo, falta `code` en una visita, falta `path` en una entrada, falta `name` en un evento, falta `visitorId`, o `site` no es un objetivo app del tenant). |
| `401` | Falta `x-mt-key` o la clave pública no existe. |
| `403` | La petición incluye `Origin` y no figura en los orígenes permitidos del tenant. |
| `404` | El `code` de la visita no existe, pertenece a otro tenant o no corresponde a un objetivo de tipo `app`. |

## Identificador de visitante (`visitorId`)

- Genera un UUID v4 la primera vez que se abre la app y guárdalo de forma persistente (`SharedPreferences` en Android, `UserDefaults` en iOS, `localStorage` en web).
- Reutiliza el mismo `visitorId` en todas las visitas y conversiones posteriores.

## Integración web (`mt.js`)

En los despliegues `dev` y `prod`, el panel, `mt.js` y la API comparten la misma URL pública (`PublicBaseUrl`). En `prod` es el dominio propio; en `dev`, el hostname de CloudFront.

```html
<script
  src="https://r.vendelo360.app/mt.js"
  data-key="pk_..."
  data-api="https://r.vendelo360.app"
  defer
></script>
```

La visita se registra automáticamente cuando la URL trae `?mt=<code>` (deduplicada por sesión), junto con la ruta de entrada (`path`). Además, `mt.js` envía un evento `entry` por sesión con la primera página abierta, tenga o no `mt`. `mt.event` registra una acción y no suma conversiones. `mt.track` registra una conversión. La compra va **solo** por `track`. Un `item.id` numérico se envía como texto. No se envían datos personales.

```js
window.mt?.event("share", {
  item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" },
  method: "whatsapp",
});
window.mt?.track("purchase", {
  value: 24.5,
  orderId: "ord-1001",
  item: { id: "arroz-1kg", type: "product", name: "Arroz 1 kg" },
});
```

## Ejemplo Android (Kotlin)

```kotlin
import android.content.Context
import android.net.Uri
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.time.Instant
import java.util.UUID

class MetricsClient(
    private val context: Context,
    private val apiUrl: String,
    private val publicKey: String,
    /** Id del objetivo `app` de este tenant (campo `site` en el entry). */
    private val siteGoalId: String,
    private val http: OkHttpClient = OkHttpClient(),
) {
    private val prefs = context.getSharedPreferences("metrics_sdk", Context.MODE_PRIVATE)

    fun visitorId(): String =
        prefs.getString("visitor_id", null) ?: UUID.randomUUID().toString().also {
            prefs.edit().putString("visitor_id", it).apply()
        }

    private fun landingPath(uri: Uri?): String {
        val path = uri?.path?.takeIf { it.startsWith("/") } ?: "/"
        val query = uri?.queryParameterNames.orEmpty()
            .filter { it != "mt" }
            .joinToString("&") { name -> "$name=${Uri.encode(uri?.getQueryParameter(name).orEmpty())}" }
        return if (query.isEmpty()) path else "$path?$query"
    }

    // Llamar una vez por sesión (al abrir la app), con o sin deep link.
    fun trackEntry(uri: Uri?) {
        val viaMessage = !uri?.getQueryParameter("mt").isNullOrBlank()
        send(
            JSONObject()
                .put("type", "entry")
                .put("visitorId", visitorId())
                .put("path", landingPath(uri))
                .put("viaMessage", viaMessage)
                .put("site", siteGoalId)
                .put("ts", Instant.now().toString())
        )
    }

    fun handleDeepLink(uri: Uri?) {
        val code = uri?.getQueryParameter("mt")?.trim().orEmpty()
        if (code.isEmpty()) return
        send(
            JSONObject()
                .put("type", "visit")
                .put("code", code)
                .put("visitorId", visitorId())
                .put("path", landingPath(uri))
                .put("ts", Instant.now().toString())
        )
    }

    // Una compra se envía solo como conversión.
    fun trackConversion(
        name: String,
        value: Double? = null,
        item: JSONObject? = null,
        method: String? = null,
        orderId: String? = null,
    ) {
        val body = JSONObject()
            .put("type", "conversion")
            .put("visitorId", visitorId())
            .put("name", name)
            .put("site", siteGoalId)
            .put("ts", Instant.now().toString())
        if (value != null) body.put("value", value)
        if (item != null) body.put("item", item)
        if (method != null) body.put("method", method)
        if (orderId != null) body.put("orderId", orderId)
        send(body)
    }

    fun trackEvent(
        name: String,
        item: JSONObject? = null,
        method: String? = null,
    ) {
        val body = JSONObject()
            .put("type", "event")
            .put("visitorId", visitorId())
            .put("name", name)
            .put("site", siteGoalId)
            .put("ts", Instant.now().toString())
        if (item != null) body.put("item", item)
        if (method != null) body.put("method", method)
        send(body)
    }

    private fun send(payload: JSONObject) {
        val req = Request.Builder()
            .url("${apiUrl.trimEnd('/')}/v1/events")
            .header("x-mt-key", publicKey)
            .post(payload.toString().toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(req).enqueue(object : okhttp3.Callback {
            override fun onFailure(call: okhttp3.Call, e: java.io.IOException) {}
            override fun onResponse(call: okhttp3.Call, response: okhttp3.Response) {
                response.close()
            }
        })
    }
}
```

## Ejemplo iOS (Swift)

```swift
import Foundation

final class MetricsClient {
    private let apiUrl: String
    private let publicKey: String
    private let defaults = UserDefaults.standard

    /// Id del objetivo `app` de este tenant (campo `site` en el entry).
    private let siteGoalId: String

    init(apiUrl: String, publicKey: String, siteGoalId: String) {
        self.apiUrl = apiUrl.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        self.publicKey = publicKey
        self.siteGoalId = siteGoalId
    }

    var visitorId: String {
        if let existing = defaults.string(forKey: "mt_visitor_id") {
            return existing
        }
        let created = UUID().uuidString
        defaults.set(created, forKey: "mt_visitor_id")
        return created
    }

    private func landingPath(_ url: URL?) -> String {
        guard let url, var components = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
            return "/"
        }
        components.queryItems = components.queryItems?.filter { $0.name != "mt" }
        if components.queryItems?.isEmpty == true { components.queryItems = nil }
        let path = components.path.hasPrefix("/") ? components.path : "/" + components.path
        if let query = components.percentEncodedQuery { return "\(path)?\(query)" }
        return path
    }

    // Llamar una vez por sesión (al abrir la app), con o sin deep link.
    func trackEntry(_ url: URL?) {
        let viaMessage = url
            .flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: false) }?
            .queryItems?.contains(where: { $0.name == "mt" && !($0.value ?? "").isEmpty }) ?? false
        send([
            "type": "entry",
            "visitorId": visitorId,
            "path": landingPath(url),
            "viaMessage": viaMessage,
            "site": siteGoalId,
            "ts": ISO8601DateFormatter().string(from: Date()),
        ])
    }

    func handleDeepLink(_ url: URL) {
        guard
            let components = URLComponents(url: url, resolvingAgainstBaseURL: false),
            let code = components.queryItems?.first(where: { $0.name == "mt" })?.value,
            !code.isEmpty
        else { return }

        send([
            "type": "visit",
            "code": code,
            "visitorId": visitorId,
            "path": landingPath(url),
            "ts": ISO8601DateFormatter().string(from: Date()),
        ])
    }

    // Una compra se envía solo como conversión.
    func trackConversion(
        name: String,
        value: Double? = nil,
        item: [String: String]? = nil,
        method: String? = nil,
        orderId: String? = nil,
    ) {
        var payload: [String: Any] = [
            "type": "conversion",
            "visitorId": visitorId,
            "name": name,
            "site": siteGoalId,
            "ts": ISO8601DateFormatter().string(from: Date()),
        ]
        if let value { payload["value"] = value }
        if let item { payload["item"] = item }
        if let method { payload["method"] = method }
        if let orderId { payload["orderId"] = orderId }
        send(payload)
    }

    func trackEvent(
        name: String,
        item: [String: String]? = nil,
        method: String? = nil,
    ) {
        var payload: [String: Any] = [
            "type": "event",
            "visitorId": visitorId,
            "name": name,
            "site": siteGoalId,
            "ts": ISO8601DateFormatter().string(from: Date()),
        ]
        if let item { payload["item"] = item }
        if let method { payload["method"] = method }
        send(payload)
    }

    private func send(_ payload: [String: Any]) {
        guard
            let url = URL(string: "\(apiUrl)/v1/events"),
            let body = try? JSONSerialization.data(withJSONObject: payload)
        else { return }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(publicKey, forHTTPHeaderField: "x-mt-key")
        request.httpBody = body

        URLSession.shared.dataTask(with: request).resume()
    }
}
```
