# YAKAFLIX

A mobile-first movie and series website with an in-page player and one catalogue source: **UG SHACKS**.

## Provider connection

- Catalogue feed: `GET https://movie-api.shacks.tech/dashboard`
- Search endpoint: `GET https://movie-api.shacks.tech/search?q={title}`
- Series episodes: `GET https://movie-api.shacks.tech/series/{sha-id}`
- MP4 playback: `GET https://movie-api.shacks.tech/stream/{sha-id}`
- Direct downloads: `GET https://movie-api.shacks.tech/download/{sha-id}`

YAKAFLIX reads the catalogue through its same-origin Vercel functions:
- `/api/ugshacks`
- `/api/ugshacks-series?id=sha-123`

The frontend groups episode records into a single series card. Viewers select an episode from the detail panel and the existing YAKAFLIX player loads the provider stream URL. The direct-download link is shown for provider-supplied movie/episode download URLs.

## Local preview

Run the repository with Vercel CLI (`vercel dev`) to exercise the API functions. Opening `index.html` as a file will not run the server-side API routes.

## Supabase

Supabase remains connected for account authentication and viewer profiles. The homepage catalogue is sourced only from UG SHACKS; it no longer mixes published Supabase demo titles or other provider feeds.

## Content and provider permissions

Only use the provider catalogue, artwork, streams and downloads within the permission granted by UG SHACKS. This integration calls the documented catalogue, series, stream and download routes. It does not bypass login, payment, DRM or other provider access controls. Verify any additional redistribution, public playback or download rights directly with the provider before enabling those uses.

Never place Supabase service-role keys, provider secrets or other privileged credentials in browser code.
