# YAKAFLIX

A mobile-first movie and series website with an in-page player and catalogue sources including **UG SHACKS** and eligible **Pearl Stream Uganda** free categories.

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


### Pearl Stream Uganda (free categories only)

- Server-side connector: `/api/pearlstream`
- The supplied APK names these non-Premium catalogue categories: Animation, Horror, Mini Series, News, Sci-Fi and Trending Movies.
- Categories marked Premium/Paid/Subscription/VIP are not queried. The connector also rejects rows whose APK isFree flag is false, and any record marked paid, premium, locked or with a positive price.
- The connector requires `PEARLSTREAM_API_KEY` in the Vercel environment; never put the key in browser code or commit it.
- The APK's legacy catalogue endpoint is plain HTTP. The YAKAFLIX route keeps the key server-side, but the upstream transport itself is not encrypted. Prefer a provider HTTPS endpoint when one is made available.
- Direct playback is accepted only when a provider record supplies an HTTPS media URL. A title without one can appear as catalogue metadata but is not presented as playable.
- The upstream endpoint refused the initial integration checks. Live catalogue counts and playback must be verified after deployment before describing the feed as operational.

## Content and provider permissions

Only use the provider catalogue, artwork, streams and downloads within the permission granted by UG SHACKS. This integration calls the documented catalogue, series, stream and download routes. It does not bypass login, payment, DRM or other provider access controls. Verify any additional redistribution, public playback or download rights directly with the provider before enabling those uses.

Never place Supabase service-role keys, provider secrets or other privileged credentials in browser code.


### APK endpoint findings

The supplied APK's movie catalogue calls `http://137.184.0.250/api.php` with `id=1` and a category name. The app's movie model uses `id`, `name`, `description`, `live_url`, `thumbnail`, `category` and `isFree`. Its separate Retrofit TV service points at `http://45.79.210.38:8111/api` but the annotated route is the literal placeholder `your_endpoint_here`; it is not a verified live channel endpoint. Do not use it as a fallback until the developer supplies a real path. The old catalogue host refused connection during the current checks, so successful feed delivery remains dependent on that host coming back online or the owner sharing a replacement HTTPS endpoint.
