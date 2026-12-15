# UG SHACKS Movie API integration

## Observed API contract

The supplied live tester response showed:

- Base URL: `https://movie-api.shacks.tech`
- Catalogue: `GET /dashboard`
- Search: `GET /search?q={title}`
- Movie details: `GET /movie/{sha-id}`
- Series graph: `GET /series/{sha-id}`
- Stream: `GET /stream/{sha-id}`
- Direct download: `GET /download/{sha-id}`
- Preview enrichment: `GET /api/preview/v2/{sha-id}`

The supplied search result contained an `items` array with `sha-<digits>` IDs, title, VJ, category, duration, size, image/backdrop, description, type/media_type, series metadata, quality and provider stream/download URLs.

## YAKAFLIX staging connector

- `api/ugshacks.js` calls the provider's documented `/dashboard` or `/search` JSON endpoint server-side.
- It validates IDs against `sha-<digits>` and constructs the provider's documented `/stream/{id}` URL from the validated ID rather than trusting arbitrary stream URLs in JSON.
- It filters rows categorised as Adult.
- The frontend maps movies to the Movies shelf and series episodes to the Series shelf; playback uses the existing YAKAFLIX in-page video player.
- Provider download URLs are not exposed in the player yet.
- The connector is on `investigate/munowatch-api-contract-2026-12`; production `main` is not changed.

## Verification still required

The provider API host could not be fetched by the current inspection service. The integration is based on the user's HTTP 200 JSON sample. A staging deployment must confirm:
1. `/api/ugshacks` returns non-empty normalized titles.
2. A representative `/stream/sha-...` response has a browser-playable media type, range support and suitable CORS headers.
3. Playback works in YAKAFLIX on Android/mobile.
4. UG SHACKS has authorised YAKAFLIX to embed and publicly distribute the selected titles.

A public catalogue or a free-to-watch label does not itself grant redistribution rights. No authentication, subscription, DRM, or payment controls are bypassed. Keep the integration off production until these checks and the provider's written permission are complete.
