# MunoWatch API contract notes for YAKAFLIX

This branch is an investigation/staging branch. It does not change the live `main` branch or production behaviour.

## Base URL resolution

The supplied APK's compiled Remote Config default in `res/hacked7e.xml` is:

- `and_api_endpoint = https://munowatch.org/api/`
- `app_redirect = https://munowatch.org/app.php`
- `app_version = 3.0`
- `download_expiry = 7`

The DEX also contains the Remote Config keys `and_api_endpoint` and `and_api_v2_endpoint`, so Firebase may override the default at runtime.

The modified build's native `Java_id_getApiUrl__` returns `https://rev-eng-ug.workers.rocks/api/`. Its native `MunoPlayer.rewriteVideoUrl` function also contains `https://rev-eng-ug.workers.rocks/api/dl/`. Those are test-build proxy/rewrite values, not proven upstream production URLs.

The PCAPdroid CSV shows TLS connections to `munoapi.com`, but it does not expose the HTTPS request path. Do not assume `https://munoapi.com/api/` until the app owner confirms it. Use `MUNO_API_BASE_URL` as a server-side setting rather than hard-coding a guess.

## Additional static-resource findings (second extraction pass)

The compiled resource table was inspected independently of DEX and PCAP:

- `res/hacked7e.xml` is a compiled Firebase Remote Config defaults resource. It directly contains `and_api_endpoint` = `https://munowatch.org/api/`, `app_redirect` = `https://munowatch.org/app.php`, `app_version` = `3.0`, and `download_expiry` = `7`.
- The DEX contains both `and_api_endpoint` and `and_api_v2_endpoint` as Remote Config keys. The static defaults resource only exposed the first key/value pair; no static value for `and_api_v2_endpoint` was recovered in that resource.
- `resources.arsc` contains the Firebase database URL `https://munowatch-8bf83.firebaseio.com` and storage host `munowatch-8bf83.appspot.com`. These establish the Firebase project identifiers embedded in this build, not permission to read private Firebase data.
- `resources.arsc` also contains public site links for `munowatch.com` terms, privacy, DMCA and plans pages. The `.com` site links do not establish that its API is the same as the `.org` default.

This is a second, independent source for the compiled API default. Runtime Firebase Remote Config can still override it. The PCAP's observed `munoapi.com` TLS traffic remains unresolved because the connection-summary CSV contains no HTTPS path or body.

## Recovered API interface routes

The path strings and parameter names below are recovered from DEX method annotations. HTTP verbs are mapped from obfuscated annotation families (GET-like `Lp11`, POST-like `Lwa2`, DELETE-like `Lx70`); route names and parameters are direct findings.

### Authentication and users

| Method | Route | Fields |
|---|---|---|
| POST form | `v2/auth/login` | `email,password,version,device_info,device` |
| POST form | `v2/auth/firebase` | `oauth_uid,oauth_provider,first_name,last_name,email,picture,link,version,device_info` |
| POST form | `v2/auth/refresh-token` | `refresh_token` |
| POST form | `v2/auth/signup` | `username,email,password,password1,version,device,device_info` |
| POST form | `v2/auth/request-password` | `email` |
| POST form | `v2/auth/update-password` | `cp,np,cmp,user_id` |
| POST form | `protected/users/token` | `user_id,instancetoken` |
| POST multipart | `protected/users/update` | Map of RequestBody plus multipart parts |
| DELETE | `protected/users/delete/{id}` | path: `id` |
| GET | `protected/count/{id}` | path: `id` |

### Catalogue and playback metadata

| Method | Route | Fields |
|---|---|---|
| GET | `protected/dashboard/v2/{id}` | path: `id` |
| GET | `protected/browse/{type}` | path: `type` |
| GET | `protected/list/{pipe}/{pid}/{uid}/{lid}` | path: `pipe,pid,uid,lid` |
| GET | `protected/list/{pipe}/{pid}/{range}/{uid}/{lid}` | path: `pipe,pid,range,uid,lid` |
| GET | `protected/shows/{pipe}/{pid}/{uid}/{lid}` | path: `pipe,pid,uid,lid` |
| GET | `protected/search/{q}/{uid}/{lid}` | path: `q,uid,lid` |
| GET | `protected/preview/v2/{vid}/{uid}` | path: `vid,uid` |
| GET | `protected/episodes/range/{vid}/{scode}/{no}` | path: `vid,scode,no` |
| POST form | `protected/view` | `uid,vid` |
| POST form | `protected/mylist` | `uid,vid` |
| POST form | `protected/like` | `uid,vid` |
| POST form | `protected/download` | `uid,vid,state` |
| POST form | `protected/duration` | `uid,vid,ldur` |

### Subscription and geo

- GET `protected/subscription/{id}/l` — path `id`
- GET `protected/subscription/{id}/s` — path `id`
- GET `protected/plans`
- GET `protected/countries`
- GET `protected/cities/{countryName}` — path `countryName`

## Header findings

- Protected catalogue and subscription calls declare `X-Api-Key` and `User-Agent: Android IOS v3.0`.
- Most auth/user calls declare the user-agent but no static app-key annotation.
- The APK contains a hard-coded JWT-like app key with an `exp` claim of 2024-05-16 04:00 UTC. The value is intentionally not copied here; it is stale and should not be reused. The owner must issue a new key.
- Login/refresh responses expose `access_token` and `refresh_token`; this inspection did not confirm which header/session scheme is used for protected API requests. Do not assume Bearer auth without owner confirmation.

## Model fields relevant to YAKAFLIX

- Catalogue item `ce1`: `id,vid,title,description,vj,image,image2,duration,playingurl,size,state,series_code,ldur,category_id,type,subscriber,paid,timestamp,downstate`.
- Search/shows item `b22`: `id,title,image,vj,vid,ldur,category_id,playingurl,subscriber,paid,state`.
- Preview `jh2`: `preview,dashboard,items`.
- Preview object `gh2` includes `playingUrl,nxt_playing_url` and entitlement/access fields `access,paid_for,user_access,issubscriber,substatus`. Exact status semantics are unknown; a populated URL is not proof of entitlement.
- Auth response `f60`: `error,error_msg,user,access_token,refresh_token`.
- Episodes `wl2`: `eps,eps_range`.

## Traffic evidence and limits

The PCAPdroid export is a connection-summary CSV, not a raw capture. It shows large HTTP/TCP receives from `munotech2.b-cdn.net` (~23.96 MB aggregate) and `munotek-vault.b-cdn.net` (~11.10 MB aggregate), repeated smaller traffic from `apposters.b-cdn.net`, TLS to `munoapi.com`, Firebase Remote Config and the modified-build proxy. The CSV has no HTTP request path, response body, JSON or decrypted TLS content. Large CDN receives are likely media delivery, but exact movie IDs/object URLs are not proven.

## YAKAFLIX integration guardrails

1. Keep provider keys and tokens server-side in Vercel environment variables.
2. Keep the provider's catalogue as the source of truth; use YAKAFLIX Supabase for YAKAFLIX accounts, watchlists, progress and local entitlements.
3. Use `protected/preview/v2/{vid}/{uid}` and episode routes only with a provider-authorized user context.
4. Respect the provider's explicit entitlement result. Do not expose `playingUrl` unless the provider confirms the user is entitled and the content can be embedded/redistributed.
5. When authorized, use YAKAFLIX's existing HLS/native player. Do not redirect users to the provider page.
6. Do not replace the live connector until the owner confirms the runtime base URL, current API key, auth header/session convention and playback access semantics.

The full extraction, response schemas, local SQLite tables, request sequence and unresolved questions are in the downloadable `MUNOWATCH_API_AUDIT.md` and `munowatch-api-map.json` produced with this investigation.


## Owner-authorized runtime capture

For a safe, debug-build-only method to record request paths, status codes and response JSON shapes without exposing credentials or playback URLs, see [`MUNOWATCH_DEBUG_CAPTURE.md`](./MUNOWATCH_DEBUG_CAPTURE.md). This requires the app owner or developer to rebuild the app; it does not bypass authentication, subscriptions or protected playback.
