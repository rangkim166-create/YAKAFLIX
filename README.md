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
