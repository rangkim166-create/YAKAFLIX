# Owner-authorized MunoWatch API debug capture

This guide is for the app owner or a developer who can rebuild the Android app. It adds temporary, debug-build-only observability to the app's own Retrofit/OkHttp client. It does **not** bypass login, subscriptions, TLS protections, or playback restrictions.

## Before testing

1. Get the owner's approval for the test account, test titles, and test environment.
2. Use a debug build and a provider-authorized account. Do not test against other users' accounts.
3. Ask the owner for the current API base URL, current app API key, and the documented auth/session convention. The compiled APK defaults and modified-build proxy are not proof of the current production configuration.
4. Never paste API keys, access/refresh tokens, cookies, passwords, device identifiers, or full playback URLs into logs, tickets, or this repository.

## What to capture

For each owner-approved action (sign in, open catalogue, search, open a title, request episodes, start an entitled playback session), capture only:

- timestamp and a locally generated request label;
- HTTP method, hostname, and URL path (not query values);
- response status and content type;
- response byte count;
- JSON top-level key names and array lengths, not field values;
- whether the app's normal UI reports access granted/denied, without copying token or stream URL values.

Do not log request/response bodies, authorization headers, cookies, query values, or full media URLs. The response's top-level keys help map the DTO shape without exposing personal or entitlement data.

## Debug-only OkHttp interceptor (Kotlin)

Attach this interceptor only to the debug Retrofit/OkHttp client. Keep it out of the release client. It logs request metadata and, for JSON responses, only top-level property names / array length.

```kotlin
import android.util.Log
import okhttp3.Interceptor
import okhttp3.Response
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

class SafeApiShapeDebugInterceptor : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        val requestLabel = UUID.randomUUID().toString().take(8)
        val safePath = request.url.encodedPath // deliberately excludes query values

        val response = chain.proceed(request)
        val contentType = response.header("Content-Type").orEmpty()
        val body = response.peekBody(64 * 1024)
        val jsonShape = if (contentType.contains("json", ignoreCase = true)) {
            describeJsonShape(body.string())
        } else {
            "non-json"
        }

        Log.i(
            "ApiShape",
            "id=$requestLabel method=${request.method} host=${request.url.host} " +
                "path=$safePath status=${response.code} type=$contentType " +
                "bytes=${body.contentLength()} shape=$jsonShape"
        )
        return response
    }

    private fun describeJsonShape(raw: String): String = try {
        when {
            raw.trimStart().startsWith("{") -> {
                val obj = JSONObject(raw)
                "object_keys=" + obj.keys().asSequence().toList().sorted().joinToString(",")
            }
            raw.trimStart().startsWith("[") -> {
                val array = JSONArray(raw)
                "array_length=${array.length()}"
            }
            else -> "json_scalar"
        }
    } catch (_: Exception) {
        "json_shape_unavailable"
    }
}
```

The interceptor uses `peekBody`, so the app's normal response body remains readable. The shape summary contains keys only; still review logs before sharing them.

### Attach it only to the debug client

Use your existing OkHttp setup and conditionally add the interceptor:

```kotlin
val clientBuilder = OkHttpClient.Builder()

if (BuildConfig.DEBUG) {
    clientBuilder.addInterceptor(SafeApiShapeDebugInterceptor())
}

val okHttpClient = clientBuilder.build()
```

If the project has separate debug/release source sets, prefer putting the interceptor and its registration in `src/debug` so release builds cannot include it. Do not add an HTTP body logger.

## Test sequence and report template

Run one action at a time with the owner's test account:

1. Sign in.
2. Load the dashboard/catalogue.
3. Open a known title's preview.
4. Request that title's episode list, if it is a series.
5. Start playback only for a title the test account is entitled to watch.

For each request, record a row like this (example values are placeholders, not observed API results):

| Action | Method + path | Status | Content type | JSON keys / array length | UI access result |
|---|---|---:|---|---|---|
| Catalogue | GET /path-from-debug-log | 200 | application/json | data, items | not applicable |
| Preview | GET /path-from-debug-log | 200 | application/json | preview, items | granted/denied as shown by app |

Before sharing the report, remove user IDs, email addresses, request IDs if they can identify a person, and any other personal data. Keep stream URLs and token values out entirely.

## What YAKAFLIX needs from the owner

To complete a legitimate integration, the owner must provide through a secure channel:

- the current production or partner API base URL;
- a newly issued API key for the integration (not a key copied from the APK);
- the supported auth/session scheme and refresh flow;
- a test account and a small set of test title IDs;
- written confirmation of which catalogue metadata and playback streams may be embedded or redistributed, and under what entitlement rules.

YAKAFLIX should call the API server-side, preserve the provider's access decisions, and pass only authorized playback URLs to its internal player when embedding is permitted. Do not deploy the connector based on guessed endpoints or a captured URL alone.
