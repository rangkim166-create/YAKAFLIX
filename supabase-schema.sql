-- YAKAFLIX production foundation
-- Run this file in the SQL editor of the dedicated YAKAFLIX Supabase project.
-- Never expose the service-role key in the browser.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Viewer',
  avatar_key text not null default 'default',
  is_kids boolean not null default false,
  created_at timestamptz not null default now(),
  unique(user_id, display_name)
);

create table if not exists public.titles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  synopsis text not null default '',
  poster_url text,
  backdrop_url text,
  release_year integer,
  content_type text not null default 'movie' check (content_type in ('movie','series','episode','channel')),
  genres text[] not null default '{}',
  language text,
  vj_name text,
  duration_seconds integer,
  is_published boolean not null default false,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Private bucket for YAKAFLIX-owned or licensed video files.
-- Store object paths (not public URLs or provider URLs) in video_assets.playback_url.
insert into storage.buckets (id, name, public)
values ('yakaflix-media', 'yakaflix-media', false)
on conflict (id) do update set public = false;

create table if not exists public.video_assets (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references public.titles(id) on delete cascade,
  asset_kind text not null check (asset_kind in ('stream','download','trailer','subtitle')),
  playback_url text not null,
  mime_type text,
  language text,
  quality_label text,
  is_downloadable boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.watchlist (
  user_id uuid not null references auth.users(id) on delete cascade,
  title_id uuid not null references public.titles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,title_id)
);

create table if not exists public.watch_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  title_id uuid not null references public.titles(id) on delete cascade,
  position_seconds integer not null default 0 check(position_seconds >= 0),
  duration_seconds integer not null default 0 check(duration_seconds >= 0),
  updated_at timestamptz not null default now(),
  primary key(user_id,title_id)
);

create table if not exists public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title_id uuid references public.titles(id) on delete cascade,
  entitlement_type text not null check(entitlement_type in ('subscription','rental','purchase')),
  status text not null default 'pending' check(status in ('pending','active','expired','revoked','failed')),
  starts_at timestamptz,
  expires_at timestamptz,
  provider_reference text,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_minor bigint not null check(amount_minor > 0),
  currency text not null default 'UGX',
  provider text not null,
  provider_reference text unique,
  status text not null default 'pending' check(status in ('pending','successful','failed','refunded')),
  created_at timestamptz not null default now(),
  verified_at timestamptz
);

comment on column public.video_assets.playback_url is 'Private Storage object path inside yakaflix-media, e.g. movies/example/title.mp4. Never store a public provider URL here.';

create index if not exists titles_published_idx on public.titles(is_published, created_at desc);
create index if not exists assets_title_kind_idx on public.video_assets(title_id, asset_kind) where is_active;
create index if not exists entitlements_user_status_idx on public.entitlements(user_id,status,expires_at);
create index if not exists progress_user_updated_idx on public.watch_progress(user_id,updated_at desc);

alter table public.profiles enable row level security;
alter table public.titles enable row level security;
alter table public.video_assets enable row level security;
alter table public.watchlist enable row level security;
alter table public.watch_progress enable row level security;
alter table public.entitlements enable row level security;
alter table public.payment_transactions enable row level security;

drop policy if exists "Users manage own profiles" on public.profiles;
create policy "Users manage own profiles" on public.profiles for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Published titles are visible" on public.titles;
create policy "Published titles are visible" on public.titles for select to anon, authenticated using (is_published = true);

drop policy if exists "Users manage own watchlist" on public.watchlist;
create policy "Users manage own watchlist" on public.watchlist for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own progress" on public.watch_progress;
create policy "Users manage own progress" on public.watch_progress for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users read own entitlements" on public.entitlements;
create policy "Users read own entitlements" on public.entitlements for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users read own payments" on public.payment_transactions;
create policy "Users read own payments" on public.payment_transactions for select to authenticated using (auth.uid() = user_id);

-- Video asset URLs are intentionally not public. Deliver them through a server-side
-- entitlement check / signed URL function before enabling paid playback or downloads.
-- Admin write policies should be added only after a verified server-side admin role exists.
