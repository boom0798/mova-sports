-- Covers, gallery, bookmarks, activity posts, and display-only prices.
-- Row Level Security is enabled on every new table.

alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists cover_url text,
  add column if not exists home_lat double precision,
  add column if not exists home_lng double precision;

alter table public.communities
  add column if not exists banner_url text;

alter table public.events
  add column if not exists cover_url text,
  add column if not exists skill_level text not null default 'all',
  add column if not exists format text not null default 'social',
  add column if not exists price_php integer,
  add column if not exists duration_minutes integer;

alter table public.events drop constraint if exists events_skill_level_check;
alter table public.events
  add constraint events_skill_level_check
  check (skill_level in ('all', 'beginner', 'intermediate', 'competitive'));

alter table public.posts
  add column if not exists kind text not null default 'note',
  add column if not exists distance_km numeric,
  add column if not exists duration_minutes integer,
  add column if not exists map_lat double precision,
  add column if not exists map_lng double precision;

alter table public.posts drop constraint if exists posts_kind_check;
alter table public.posts
  add constraint posts_kind_check check (kind in ('note', 'activity'));

alter table public.reactions drop constraint if exists reactions_kind_check;
alter table public.reactions
  add constraint reactions_kind_check
  check (kind in ('cheer', 'hype', 'respect', 'heart', 'clap', 'trophy'));

create table if not exists public.saved_events (
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  url text not null,
  caption text not null default '',
  category text not null default 'Session',
  created_at timestamptz not null default now()
);

alter table public.saved_events enable row level security;
alter table public.gallery_items enable row level security;

grant update (avatar_url, cover_url, home_lat, home_lng) on public.profiles to authenticated;
grant update (banner_url) on public.communities to authenticated;
grant update (cover_url) on public.events to authenticated;
grant select, insert, delete on public.saved_events to authenticated;
grant select, insert, delete on public.gallery_items to authenticated;

create policy saved_own on public.saved_events
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy gallery_select on public.gallery_items
for select using (
  owner_id = auth.uid()
  or exists (select 1 from public.profiles p where p.id = owner_id)
);

create policy gallery_insert on public.gallery_items
for insert to authenticated
with check (owner_id = auth.uid());

create policy gallery_delete on public.gallery_items
for delete to authenticated
using (owner_id = auth.uid());

create policy communities_banner on public.communities
for update to authenticated
using (
  exists (
    select 1 from public.community_members m
    where m.community_id = communities.id
      and m.user_id = auth.uid()
      and m.role in ('owner', 'moderator')
  )
)
with check (
  exists (
    select 1 from public.community_members m
    where m.community_id = communities.id
      and m.user_id = auth.uid()
      and m.role in ('owner', 'moderator')
  )
);

create policy events_cover on public.events
for update to authenticated
using (public.can_manage_event(id))
with check (public.can_manage_event(id));
