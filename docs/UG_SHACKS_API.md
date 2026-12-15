# UG SHACKS Movie API integration

## Observed API contract

The supplied live tester response and current staging checks show:

- Base URL: `https://movie-api.shacks.tech`
- Catalogue: `GET /dashboard`
- Search: `GET /search?q={title}`
- Movie details: `GET /movie/{sha-id}`
- Series graph: `GET /series/{sha-id}`
- Stream: `GET /stream/{sha-id}`
- Direct download: `GET /download/{sha-id}`
- Preview enrichment: `GET /api/preview/v2/{sha-id}`

Catalogue items use `sha-<digits>` IDs and include title, VJ, category, duration, size, image/backdrop, description, type/media_type and series metadata.

## YAKAFLIX staging implementation

- `api/ugshacks.js` fetches `/dashboard` or `/search` server-side, validates IDs and creates provider stream URLs from validated IDs.
- The latest tested dashboard response contains 780 records. The frontend requests up to 1,000 and displays the available feed.
- The feed returned 151 episode records marked as Series. The frontend collapses those episode rows into one shelf card per `series_code`.
- `api/ugshacks-series.js` calls `/series/:id`, flattens the provider's season/episode response and builds validated stream/download URLs for each episode.
- In series details, viewers select an episode and play it inside the existing YAKAFLIX player.
- Movie/episode stream URLs use `/stream/:id`; the player exposes the matching `/download/:id` link for MP4.
- Adult rows are retained and marked. They are not mixed into general shelves, saved lists or continue-watching; the separate Adult shelf requires an 18+ date-of-birth check in the current browser session and is unavailable in the Kids profile.

## Current Adult feed gap

The live `/dashboard` response tested on staging contained zero records with an Adult category/flag. The separate Adult navigation tab shown in the provider's portal is not defined as an API route in the route specification supplied so far. The YAKAFLIX shelf and age gate are ready, but the Adult catalogue cannot populate until UG SHACKS supplies its Adult JSON route or adds those records to `/dashboard`.

## Staging verification

- Staging API returned HTTP 200 and 780 catalogue records.
- Search for `Sacrifice` returned provider title records.
- `/series/sha-38762` returned HTTP 200 and 16 episode records for Love Better Than Immortality.
- `/stream/sha-56607` returned HTTP 200, `video/mp4`, and `Accept-Ranges: bytes` in a server-side HEAD test; the user also confirmed the stream plays directly on their phone.
- YAKAFLIX's in-app playback path is wired to the provider stream URL, but must still be confirmed by playing a title from the staging preview on an Android browser.

## Rights and security scope

The user reports that UG SHACKS granted permission to use the API. The integration uses the provider's published JSON, stream and download endpoints. It does not bypass authentication, paid access, DRM, or provider restrictions. Do not publish the provider feed on production until the staging playback test is successful and the provider's scope of permission covers the titles and downloads being offered.

The connector is on `investigate/munowatch-api-contract-2026-12`; production `main` remains unchanged.
