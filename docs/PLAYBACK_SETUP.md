# YAKAFLIX playback setup

## What was actually broken

The catalogue connectors return title metadata (title, artwork, year, type and provider page). They deliberately do not return a playable video URL. The browser then opens the player with no \`streamUrl\`, so there is nothing for the \`<video>\` element, HLS.js or Shaka Player to load.

The \`video_assets\` table already existed in the Supabase schema, but the site had no server endpoint that checked an account's entitlement and delivered a private media URL. This guide describes that YAKAFLIX-owned media path.

## Supported path in this branch

1. A YAKAFLIX account signs in.
2. \`POST /api/playback\` validates the user's Supabase access token.
3. The server checks for an active title entitlement or an active site-wide subscription.
4. The server finds an active \`stream\` asset for that YAKAFLIX title.
5. The server signs a short-lived URL to a private MP4 object in Supabase Storage.
6. The existing in-app player plays that URL. The service-role key never goes to the browser.

The API intentionally does not accept external provider page URLs, arbitrary stream URLs, or provider movie IDs. It cannot turn a scraped catalogue record into a playable film.

## One-time Supabase setup

Run the updated \`supabase-schema.sql\` in the YAKAFLIX Supabase SQL Editor. It creates the private \`yakaflix-media\` bucket and documents the \`video_assets.playback_url\` field.

Upload an MP4 that YAKAFLIX owns or is licensed to stream into that private bucket. Use a simple object path such as:

\`movies/sample-title/main.mp4\`

Create an active published \`titles\` row and note its UUID. Then create the media asset row, replacing the placeholder UUID and object path:

\`\`\`sql
insert into public.video_assets
  (title_id, asset_kind, playback_url, mime_type, quality_label, is_downloadable, is_active)
values
  ('00000000-0000-4000-8000-000000000001',
   'stream',
   'movies/sample-title/main.mp4',
   'video/mp4',
   '1080p',
   false,
   true);
\`\`\`

Grant a test user an entitlement to that title. Replace both placeholder UUIDs with the title ID and the test user's Supabase Auth user ID:

\`\`\`sql
insert into public.entitlements
  (user_id, title_id, entitlement_type, status, starts_at)
values
  ('00000000-0000-4000-8000-000000000002',
   '00000000-0000-4000-8000-000000000001',
   'purchase',
   'active',
   now());
\`\`\`

Do not grant entitlements to users unless the content has actually been purchased, rented, or otherwise granted by YAKAFLIX.

## Vercel environment variables

Add these to the Vercel project for the preview environment first, then redeploy the preview:

| Variable | Value |
|---|---|
| \`YAKA_SUPABASE_URL\` | \`https://mfihnxdnhurwiicobiti.supabase.co\` |
| \`YAKA_SUPABASE_PUBLISHABLE_KEY\` | The same \`sb_publishable_...\` key used by the browser app |
| \`YAKA_SUPABASE_SERVICE_ROLE_KEY\` | The project's private server-side service-role/secret key |
| \`YAKA_MEDIA_BUCKET\` | \`yakaflix-media\` (optional; this is the default) |

Never put \`YAKA_SUPABASE_SERVICE_ROLE_KEY\` in \`app.js\`, HTML, a public GitHub file, or a \`NEXT_PUBLIC_\` variable. Only add it as a Vercel server-side environment variable.

## Test

1. Open the preview and sign in as the test user.
2. Open the published local YAKAFLIX title.
3. Press Play.
4. Expected result: \`/api/playback\` returns a temporary signed MP4 URL and playback starts inside the YAKAFLIX modal.
5. If the title has no media row, the endpoint returns a clear “no video file attached” response. If the user has no active entitlement, it returns HTTP 403.

## Format limits

- This private Storage signer currently serves single-file MP4 assets.
- The browser player also supports authorized external HLS manifests and Shaka-based DASH/Widevine streams when an authorized playback response supplies those fields.
- Private HLS/DASH packages need segment-aware URL signing or a media gateway. Signing only a master playlist is not enough because the playlist's segment requests also need access.
- The MunoWatch, PearlPlay, PearlPix and Kawogo public-page connectors remain catalogue-only. They do not produce playback URLs, and this branch does not bypass their accounts, payments or DRM.

## Deployment boundary

All changes described here are on \`investigate/munowatch-api-contract-2026-12\`. They do not alter the production \`main\` branch or production site until the changes are explicitly merged and deployed.
