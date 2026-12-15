# UG SHACKS API connection

Provider API base: `https://movie-api.shacks.tech`.

## Routes used

- `GET /dashboard` — public catalogue feed.
- `GET /search?q={title}` — provider title search endpoint (available for future server-side search wiring).
- `GET /series/{sha-id}` — series/season/episode records.
- `GET /stream/{sha-id}` — MP4 stream.
- `GET /download/{sha-id}` — provider download route.

## YAKAFLIX implementation

- `api/ugshacks.js` fetches the provider catalogue server-side, normalizes `sha-<digits>` IDs, validates poster URLs and exposes provider stream metadata.
- `api/ugshacks-series.js` resolves a series ID, flattens season/episode payloads and creates stream/download URLs only for validated provider IDs.
- The homepage catalogue is exclusively loaded from `/api/ugshacks`. Legacy Kawogo, MunoWatch, PearlPix and PearlPlay API endpoints and their frontend loaders are removed.
- Series episode rows are collapsed to one series card. Selecting an episode updates the existing in-page player to its UG SHACKS MP4 URL.
- Supabase remains for account sign-in/profile records, not as a second movie catalogue source.

## Operational notes

The catalogue endpoint applies a short shared cache and caps response size. It ignores malformed IDs and non-HTTPS artwork. Browser playback depends on the provider's stream availability, media headers and browser/device support. A server-side MP4 response check does not by itself guarantee playback on every browser.

Only offer the streams/downloads within the permission UG SHACKS granted. This implementation does not bypass DRM, authentication, payment or other provider controls.
