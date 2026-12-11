-- TRAFFICMIND AI — Supabase schema
-- Run this in the Supabase SQL editor to enable the cloud backend.
-- Tables mirror the local (IndexedDB/localStorage) data model so the app can
-- sync when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY are configured.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  role text not null default 'passenger' check (role in ('passenger','driver','admin')),
  vehicle text not null default 'car',
  phone text,
  active boolean not null default true,
  prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.incidents (
  id text primary key,
  category text not null,
  status text not null default 'pending',
  description text not null,
  region_id text not null,
  lat double precision not null,
  lng double precision not null,
  reporter_name text not null,
  confirms integer not null default 0,
  denies integer not null default 0,
  image text,
  road_name text,
  source text not null default 'user',
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.favorites (
  id text primary key,
  user_id text not null,
  name text not null,
  origin jsonb not null,
  destination jsonb not null,
  profile text not null,
  mode text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_places (
  id text primary key,
  user_id text not null,
  place jsonb not null,
  saved_at timestamptz not null default now()
);

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.incidents enable row level security;
alter table public.favorites enable row level security;
alter table public.saved_places enable row level security;

-- Incidents: anyone can read; authenticated users can insert; owners/admins moderate.
create policy "incidents readable by all" on public.incidents
  for select using (true);
create policy "incidents insertable by authenticated" on public.incidents
  for insert with check (auth.role() = 'authenticated');
create policy "incidents updatable by authenticated" on public.incidents
  for update using (auth.role() = 'authenticated');

-- Profiles: users read/update own profile.
create policy "profiles read own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles upsert own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles update own" on public.profiles
  for update using (auth.uid() = id);

-- Favorites / saved places: owner only.
create policy "favorites owner" on public.favorites
  for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
create policy "saved_places owner" on public.saved_places
  for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);

-- Auto-create profile row on signup.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, name, email, role, vehicle)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'passenger'),
    coalesce(new.raw_user_meta_data->>'vehicle', 'car')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
