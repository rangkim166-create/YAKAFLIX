# YAKAFLIX

Your movie world — a mobile-first streaming catalogue frontend.

## Current build
- Responsive dark homepage and navigation
- Demo movie/series catalogue cards
- Search and category filters
- Title details modal
- Mobile menu
- Login and watchlist interaction placeholders

## Preview locally
Open `index.html` in a browser or serve this folder with any static web server.

## Vercel deployment
Import this GitHub repository into Vercel. This is a static frontend: use the repository root as the output and no build command is required.

## Supabase integration (next phase)
When the new Supabase project is connected, add:
1. Supabase Auth for account creation, sign-in, password reset and profiles.
2. Database tables for titles, categories, genres, watchlists, favourites and viewing progress.
3. Admin-only catalogue management with role checks enforced server-side.
4. Payment provider integration and verified subscription/entitlement records.
5. Authorized playback URLs and secure playback access checks.

Never place Supabase service-role keys, payment secrets or provider credentials in browser code. Use server-side functions for privileged operations.

## Content rights
The current catalogue entries and artwork are demo/sample content. There are no licensed films, channels, VJ narration tracks or playable streams in this initial build. Only publish content you own, have licensed, or are otherwise authorized to distribute. Do not bypass another service's access controls.


## Production foundation added
- A dedicated player shell now supports authorised stream URLs and optional download URLs when supplied in title data.
- The player deliberately refuses to pretend sample catalogue entries are playable.
- `supabase-schema.sql` defines the first production tables for profiles, titles, video assets, watchlists, viewing progress, entitlements and payment transactions.
- Row-level security protects personal records. Video assets are not exposed through public read policies; a server-side entitlement check must issue playback/download access.
- Payment status must be verified server-side with the payment provider before an entitlement is activated.

## Next connection steps
1. Create/connect the dedicated YAKAFLIX Supabase project and run `supabase-schema.sql`.
2. Configure Supabase Auth and a server-side admin role.
3. Add licensed content assets and implement signed playback/download delivery.
4. Connect a supported payment provider and verify callbacks/webhooks server-side.
