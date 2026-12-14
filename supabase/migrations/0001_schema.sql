-- MOVA schema. Row Level Security is enabled on every table in this file.
-- Policies live in 0003 so a half-applied migration still denies client access.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text not null,
  bio text not null default '',
  city text not null default 'tagum' check (city in ('davao', 'tagum')),
  sports text[] not null default '{}',
  avatar_color text not null default '#BEE639',
  profile_visibility text not null default 'public' check (profile_visibility in ('public', 'members', 'private')),
  show_city boolean not null default true,
  allow_messages boolean not null default true,
  push_opt_in boolean not null default false,
  expo_push_token text,
  is_demo boolean not null default false,
  is_steward boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint profiles_username_shape check (username ~ '^[a-z0-9_]{3,20}$'),
  constraint profiles_sports_known check (
    sports <@ array['pickleball', 'running', 'hiking', 'basketball', 'zumba', 'step_dance']::text[]
  )
);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  constraint follows_not_self check (follower_id <> followee_id)
);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null check (city in ('davao', 'tagum')),
  sport text not null check (sport in ('pickleball', 'running', 'hiking', 'basketball', 'zumba', 'step_dance')),
  description text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.community_members (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'moderator', 'member')),
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  community_id uuid references public.communities (id) on delete set null,
  city text not null check (city in ('davao', 'tagum')),
  sport text not null check (sport in ('pickleball', 'running', 'hiking', 'basketball', 'zumba', 'step_dance')),
  body text not null check (char_length(body) between 1 and 2000),
  moderation_status text not null default 'visible' check (moderation_status in ('visible', 'hidden')),
  created_at timestamptz not null default now()
);

create table public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  url text not null,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.reactions (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('cheer', 'hype', 'respect')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  community_id uuid references public.communities (id) on delete set null,
  host_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  sport text not null check (sport in ('pickleball', 'running', 'hiking', 'basketball', 'zumba', 'step_dance')),
  city text not null check (city in ('davao', 'tagum')),
  description text not null default '',
  starts_at timestamptz not null,
  timezone text not null default 'Asia/Manila',
  location_name text not null,
  address text not null default '',
  lat double precision,
  lng double precision,
  capacity integer not null check (capacity between 1 and 500),
  created_at timestamptz not null default now()
);

create table public.event_rsvps (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('going', 'waitlist', 'cancelled')),
  waitlist_position integer,
  attendance_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table public.attendance (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  checked_in_by uuid references public.profiles (id) on delete set null,
  primary key (event_id, user_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint messages_not_self check (sender_id <> recipient_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'event', 'profile', 'community')),
  target_id uuid not null,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'hidden', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null
);

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  action text not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);

create table public.push_deliveries (
  idempotency_key text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  notification_id uuid references public.notifications (id) on delete set null,
  status text not null check (status in ('pending', 'sent', 'failed')),
  expo_ticket jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.account_deletions (
  user_id uuid primary key,
  deleted_at timestamptz not null default now()
);

create index posts_feed_idx on public.posts (city, sport, created_at desc);
create index events_when_idx on public.events (city, sport, starts_at);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index messages_parties_idx on public.messages (recipient_id, created_at desc);
create index reports_status_idx on public.reports (status, created_at desc);

alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.attendance enable row level security;
alter table public.notifications enable row level security;
alter table public.messages enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.push_deliveries enable row level security;
alter table public.account_deletions enable row level security;

create view public.event_counts
with (security_invoker = false) as
select
  event_id,
  count(*) filter (where status = 'going')::integer as going_count,
  count(*) filter (where status = 'waitlist')::integer as waitlist_count
from public.event_rsvps
group by event_id;
