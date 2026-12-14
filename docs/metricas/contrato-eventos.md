# Contrato HTTP de eventos (`POST /v1/events`)

Este documento describe cómo integrar una aplicación (web o móvil) con la ingesta de eventos de visitas y conversiones.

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
  "ts": "2026-12-09T15:30:00.000Z"
}
```

### 2. Evento de conversión (`conversion`)

Se envía cuando el visitante completa una acción relevante (registro, compra, etc.). No necesita `code`: el servidor lo atribuye al último `code` registrado para ese `visitorId` (último toque). Si el visitante no tiene atribución previa, el evento se descarta silenciosamente.

```json
{
  "type": "conversion",
  "visitorId": "550e8400-e29b-41d4-a716-446655440000",
  "name": "signup",
  "value": 1,
  "ts": "2026-12-09T15:35:00.000Z"
}
```

- `ts` es opcional (ISO 8601 con zona horaria); si se omite, el servidor usa su hora actual.
- `name` y `value` son opcionales.

## Códigos de respuesta

| Código | Significado |
| --- | --- |
| `202` | Evento aceptado (incluye conversiones sin atribución previa, que se descartan). |
| `400` | JSON inválido o campos fuera de esquema (por ejemplo, falta `code` en una visita o falta `visitorId`). |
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

La visita se registra automáticamente cuando la URL trae `?mt=<code>` (deduplicada por sesión). Para registrar conversiones:

```js
window.mt?.track("signup", { value: 1 });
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
    private val http: OkHttpClient = OkHttpClient(),
) {
    private val prefs = context.getSharedPreferences("metrics_sdk", Context.MODE_PRIVATE)

    fun visitorId(): String =
        prefs.getString("visitor_id", null) ?: UUID.randomUUID().toString().also {
            prefs.edit().putString("visitor_id", it).apply()
        }

    fun handleDeepLink(uri: Uri?) {
        val code = uri?.getQueryParameter("mt")?.trim().orEmpty()
        if (code.isEmpty()) return
        send(
            JSONObject()
                .put("type", "visit")
                .put("code", code)
                .put("visitorId", visitorId())
                .put("ts", Instant.now().toString())
        )
    }

    fun trackConversion(name: String, value: Double? = null) {
        val body = JSONObject()
            .put("type", "conversion")
            .put("visitorId", visitorId())
            .put("name", name)
            .put("ts", Instant.now().toString())
        if (value != null) body.put("value", value)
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

    init(apiUrl: String, publicKey: String) {
        self.apiUrl = apiUrl.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        self.publicKey = publicKey
    }

    var visitorId: String {
        if let existing = defaults.string(forKey: "mt_visitor_id") {
            return existing
        }
        let created = UUID().uuidString
        defaults.set(created, forKey: "mt_visitor_id")
        return created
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
            "ts": ISO8601DateFormatter().string(from: Date()),
        ])
    }

    func trackConversion(name: String, value: Double? = nil) {
        var payload: [String: Any] = [
            "type": "conversion",
            "visitorId": visitorId,
            "name": name,
            "ts": ISO8601DateFormatter().string(from: Date()),
        ]
        if let value { payload["value"] = value }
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
