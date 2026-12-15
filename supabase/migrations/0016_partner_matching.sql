-- Partner matching: find sports partners nearby, invite them, and open a direct chat when both agree.
-- Row Level Security is enabled on every new table.
--
-- Privacy rules:
--   * No GPS. A player who turns on "Looking for partners" picks a coarse area from a short list per city.
--   * Area centres live only in public.partner_areas, which clients cannot read. Distances are measured
--     between area centres and rounded (under 1 km -> 0, up to 10 km -> nearest km, beyond -> nearest 5 km),
--     the same rule as src/domain/partners.ts roundKm().
--   * public.partner_settings is readable and writable only by its owner. Nobody else ever sees an area.
--   * nearby_partners() returns public profile fields and the rounded km only, never an area or coordinates,
--     and leaves out the caller, blocked pairs (either way), deleted users, private profiles and anyone not looking.
--   * Clients cannot insert or update invites or chats directly. invite_partner, respond_partner_invite and
--     cancel_partner_invite do the work; accepting opens the pair's direct chat in the same transaction.
--   * A block cancels any pending invite between the pair. Deleting an account removes its partner settings.

-- 1. Areas -------------------------------------------------------------------
-- Approximate centres (to about 1 km), kept in step with src/domain/areas.ts.

create table if not exists public.partner_areas (
  code text primary key,
  city text not null check (city in ('davao', 'tagum')),
  label text not null,
  lat double precision not null,
  lng double precision not null,
  unique (code, city)
);

alter table public.partner_areas enable row level security;

insert into public.partner_areas (code, city, label, lat, lng) values
  ('davao-poblacion', 'davao', 'Poblacion', 7.070, 125.611),
  ('davao-bajada', 'davao', 'Bajada', 7.088, 125.612),
  ('davao-lanang', 'davao', 'Lanang', 7.102, 125.640),
  ('davao-buhangin', 'davao', 'Buhangin', 7.115, 125.615),
  ('davao-matina', 'davao', 'Matina', 7.060, 125.588),
  ('davao-ecoland', 'davao', 'Ecoland', 7.054, 125.601),
  ('davao-talomo', 'davao', 'Talomo', 7.048, 125.565),
  ('davao-toril', 'davao', 'Toril', 7.017, 125.499),
  ('tagum-magugpo', 'tagum', 'Magugpo Poblacion', 7.448, 125.807),
  ('tagum-visayan-village', 'tagum', 'Visayan Village', 7.465, 125.815),
  ('tagum-apokon', 'tagum', 'Apokon', 7.433, 125.832),
  ('tagum-mankilam', 'tagum', 'Mankilam', 7.456, 125.788),
  ('tagum-la-filipina', 'tagum', 'La Filipina', 7.480, 125.795),
  ('tagum-canocotan', 'tagum', 'Canocotan', 7.425, 125.802),
  ('tagum-madaum', 'tagum', 'Madaum', 7.370, 125.833)
on conflict (code) do update
  set city = excluded.city, label = excluded.label, lat = excluded.lat, lng = excluded.lng;

-- 2. My settings -------------------------------------------------------------

create table if not exists public.partner_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  looking boolean not null default false,
  city text not null check (city in ('davao', 'tagum')),
  area text,
  sports text[] not null default '{}',
  note text not null default '' check (char_length(note) <= 140),
  updated_at timestamptz not null default now(),
  -- The area must belong to the chosen city.
  constraint partner_settings_area_fk foreign key (area, city) references public.partner_areas (code, city),
  constraint partner_settings_sports_known check (
    sports <@ array['pickleball', 'running', 'hiking', 'basketball', 'zumba', 'step_dance']::text[]
  ),
  constraint partner_settings_looking_ready check (not looking or (area is not null and cardinality(sports) > 0))
);

alter table public.partner_settings enable row level security;

-- Every new area pick, kept even when someone removes their settings, so the weekly limit holds.
-- Someone who keeps moving their own area could compare distances and work out where another
-- player is, so a player can pick a new area at most twice in any 7 days. Clearing it is always fine.
create table if not exists public.partner_area_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  area text not null,
  changed_at timestamptz not null default now()
);

create index if not exists partner_area_log_user_idx on public.partner_area_log (user_id, changed_at desc);

alter table public.partner_area_log enable row level security;

create or replace function public.partner_settings_touch()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  last_area text;
  recent int;
begin
  new.updated_at := now();
  if new.area is not null then
    select l.area into last_area
      from public.partner_area_log l
      where l.user_id = new.user_id
      order by l.changed_at desc, l.id desc
      limit 1;
    if last_area is null and tg_op = 'UPDATE' then
      last_area := old.area;
    end if;
    if last_area is distinct from new.area then
      select count(*) into recent
        from public.partner_area_log l
        where l.user_id = new.user_id and l.changed_at > now() - interval '7 days';
      if recent >= 2 then
        raise exception 'area_change_limit: you can pick a new area twice a week'
          using errcode = 'P0001';
      end if;
      insert into public.partner_area_log (user_id, area) values (new.user_id, new.area);
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.partner_settings_touch() from public, anon, authenticated;

drop trigger if exists partner_settings_touch on public.partner_settings;
create trigger partner_settings_touch
  before insert or update on public.partner_settings
  for each row execute function public.partner_settings_touch();

-- 3. Invites -----------------------------------------------------------------
-- One row per pair. Inviting again after a decline reuses the row.

create table if not exists public.partner_invites (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint partner_invites_not_self check (from_id <> to_id)
);

create unique index if not exists partner_invites_pair on public.partner_invites (least(from_id, to_id), greatest(from_id, to_id));
create index if not exists partner_invites_to_idx on public.partner_invites (to_id, status);

alter table public.partner_invites enable row level security;

-- 4. Helpers (internal) ------------------------------------------------------

-- The same rounding as roundKm() in src/domain/partners.ts. Works on km already rounded to 0.1.
create or replace function public.partner_round_km(p_km numeric)
returns integer
language sql
immutable
as $$
  select case
    when p_km is null then null
    when p_km < 1 then 0
    when p_km <= 10 then round(p_km)::integer
    else (round(p_km / 5) * 5)::integer
  end;
$$;

-- Rounded km between two area centres, or null when either is missing.
create or replace function public.partner_area_km(p_a text, p_b text)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select public.partner_round_km(round((
    6371 * 2 * atan2(
      sqrt(
        power(sin(radians(b.lat - a.lat) / 2), 2)
        + cos(radians(a.lat)) * cos(radians(b.lat)) * power(sin(radians(b.lng - a.lng) / 2), 2)
      ),
      sqrt(1 - (
        power(sin(radians(b.lat - a.lat) / 2), 2)
        + cos(radians(a.lat)) * cos(radians(b.lat)) * power(sin(radians(b.lng - a.lng) / 2), 2)
      ))
    )
  )::numeric, 1))
  from public.partner_areas a, public.partner_areas b
  where a.code = p_a and b.code = p_b;
$$;

create or replace function public.partner_level_rank(p_level text)
returns integer
language sql
immutable
as $$
  select case p_level when 'beginner' then 0 when 'intermediate' then 1 when 'competitive' then 2 else null end;
$$;

-- Others can find this player: a live, non-private profile that is looking and has an area.
create or replace function public.partner_discoverable(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.partner_settings s
    join public.profiles p on p.id = s.user_id
    where s.user_id = p_user
      and s.looking
      and s.area is not null
      and p.deleted_at is null
      and p.profile_visibility <> 'private'
  );
$$;

-- 5. Nearby players ----------------------------------------------------------
-- Public profile fields plus a rounded km. No area, no coordinates. Empty while the caller is not looking
-- (or keeps a private profile): you see others only while they can see you.
-- "Fits my level" keeps players whose self-rated level matches mine or is one step up (levelFit/fitsMe).

create or replace function public.nearby_partners(p_sport text default 'all', p_fits_level boolean default false, p_max_km integer default 25)
returns table (
  user_id uuid,
  display_name text,
  username text,
  avatar_color text,
  avatar_url text,
  city text,
  sports text[],
  skill_levels jsonb,
  note text,
  km integer
)
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select p.id, p.skill_levels, s.area
    from public.profiles p
    join public.partner_settings s on s.user_id = p.id
    where p.id = auth.uid() and p.deleted_at is null and p.profile_visibility <> 'private' and s.looking and s.area is not null
  ),
  found as (
    select o.id, o.display_name, o.username, o.avatar_color, o.avatar_url, s.city, s.sports, o.skill_levels, s.note,
           public.partner_area_km((select area from me), s.area) as km
    from public.partner_settings s
    join public.profiles o on o.id = s.user_id
    where s.looking
      and s.area is not null
      and o.id <> (select id from me)
      and o.deleted_at is null
      and o.profile_visibility <> 'private'
      and not public.are_blocked(o.id, (select id from me))
      and (coalesce(p_sport, 'all') = 'all' or p_sport = any (s.sports))
      and (
        not coalesce(p_fits_level, false)
        or exists (
          select 1 from unnest(s.sports) as sp
          where (coalesce(p_sport, 'all') = 'all' or sp = p_sport)
            and public.partner_level_rank(o.skill_levels ->> sp)
              - public.partner_level_rank((select skill_levels from me) ->> sp) in (0, 1)
        )
      )
  )
  select f.id, f.display_name, f.username, f.avatar_color, f.avatar_url, f.city, f.sports, f.skill_levels, f.note, f.km
  from found f
  where exists (select 1 from me)
    and f.km is not null
    and f.km <= least(greatest(coalesce(p_max_km, 25), 0), 25)
  order by f.km, f.display_name;
$$;

-- Invites waiting for my answer, with the sender's public fields and a rounded km (null if I have no area).
create or replace function public.my_partner_invites()
returns table (
  user_id uuid,
  display_name text,
  username text,
  avatar_color text,
  avatar_url text,
  city text,
  sports text[],
  skill_levels jsonb,
  note text,
  km integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select o.id, o.display_name, o.username, o.avatar_color, o.avatar_url, s.city, s.sports, o.skill_levels, s.note,
         public.partner_area_km((select ms.area from public.partner_settings ms where ms.user_id = auth.uid()), s.area),
         i.created_at
  from public.partner_invites i
  join public.profiles o on o.id = i.from_id
  join public.partner_settings s on s.user_id = i.from_id
  where auth.uid() is not null
    and i.to_id = auth.uid()
    and i.status = 'pending'
    and public.partner_discoverable(i.from_id)
    and not public.are_blocked(i.from_id, auth.uid())
  order by i.created_at desc;
$$;

-- 6. Inviting, answering, cancelling ----------------------------------------

create or replace function public.invite_partner(p_to uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_row public.partner_invites;
  v_name text;
begin
  if v_me is null then
    raise exception 'Sign in to find partners.';
  end if;
  if p_to is null or p_to = v_me then
    raise exception 'You cannot invite yourself.';
  end if;
  if public.are_blocked(v_me, p_to) or not exists (
    select 1 from public.profiles where id = p_to and deleted_at is null and profile_visibility <> 'private'
  ) then
    raise exception 'That player is not available.';
  end if;
  -- Only players others can find may invite, so nobody is approached by someone they cannot see.
  if not public.partner_discoverable(v_me) then
    raise exception 'Turn on Looking for partners first.';
  end if;
  if not public.partner_discoverable(p_to) then
    raise exception 'That player is not looking for partners right now.';
  end if;

  select * into v_row from public.partner_invites
  where least(from_id, to_id) = least(v_me, p_to) and greatest(from_id, to_id) = greatest(v_me, p_to)
  for update;

  if found then
    if v_row.status = 'pending' and v_row.from_id = v_me then
      raise exception 'You already invited this player.';
    elsif v_row.status = 'pending' then
      raise exception 'They already invited you. Accept their invite instead.';
    elsif v_row.status = 'accepted' then
      raise exception 'You are already partners.';
    elsif v_row.from_id = v_me and coalesce(v_row.responded_at, v_row.created_at) > now() - interval '14 days' then
      raise exception 'They said not now. You can invite them again later.';
    end if;
    update public.partner_invites
    set from_id = v_me, to_id = p_to, status = 'pending', created_at = now(), responded_at = null
    where id = v_row.id;
  else
    begin
      insert into public.partner_invites (from_id, to_id) values (v_me, p_to);
    exception when unique_violation then
      raise exception 'You already have an invite with this player.';
    end;
  end if;

  select display_name into v_name from public.profiles where id = v_me;
  perform public.notify_user(
    p_to, 'partner', coalesce(v_name, 'A player') || ' wants to play',
    'Open Find partners to accept or decline.',
    'partner-invite:' || v_me || ':' || p_to || ':' || extract(epoch from now())::bigint
  );
end;
$$;

-- Accept or decline. On accept, opens the pair's direct chat (direct_key = the two ids sorted and joined
-- with ':', as in 0015_chat.sql) with both participants, in this transaction, and returns its id.
create or replace function public.respond_partner_invite(p_from uuid, p_accept boolean)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_row public.partner_invites;
  v_key text;
  v_thread uuid;
  v_name text;
begin
  if v_me is null then
    raise exception 'Sign in to find partners.';
  end if;
  select * into v_row from public.partner_invites
  where from_id = p_from and to_id = v_me and status = 'pending'
  for update;
  if not found then
    raise exception 'That invite is no longer open.';
  end if;
  if public.are_blocked(v_me, p_from) then
    raise exception 'That player is not available.';
  end if;

  if not coalesce(p_accept, false) then
    update public.partner_invites set status = 'declined', responded_at = now() where id = v_row.id;
    return null;
  end if;

  if not public.partner_discoverable(p_from) then
    raise exception 'That player is not available.';
  end if;
  update public.partner_invites set status = 'accepted', responded_at = now() where id = v_row.id;

  v_key := least(v_me, p_from)::text || ':' || greatest(v_me, p_from)::text;
  insert into public.chat_threads (kind, direct_key) values ('direct', v_key)
  on conflict (direct_key) do nothing;
  select id into v_thread from public.chat_threads where direct_key = v_key;
  insert into public.chat_participants (thread_id, user_id) values (v_thread, v_me), (v_thread, p_from)
  on conflict (thread_id, user_id) do nothing;

  select display_name into v_name from public.profiles where id = v_me;
  perform public.notify_user(
    p_from, 'partner', 'You matched with ' || coalesce(v_name, 'a player'),
    'Say hello in your new chat.',
    'partner-match:' || v_key
  );
  return v_thread;
end;
$$;

create or replace function public.cancel_partner_invite(p_to uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to find partners.';
  end if;
  delete from public.partner_invites where from_id = auth.uid() and to_id = p_to and status = 'pending';
  if not found then
    raise exception 'There is no invite to cancel.';
  end if;
end;
$$;

-- Our direct chat, or null when there is none or one of us blocked the other.
create or replace function public.direct_chat_with(p_other uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select t.id from public.chat_threads t
  where auth.uid() is not null
    and p_other is not null
    and t.kind = 'direct'
    and t.direct_key = least(auth.uid(), p_other)::text || ':' || greatest(auth.uid(), p_other)::text
    and public.can_read_chat(t.id);
$$;

-- 7. Blocks and account deletion clean up ------------------------------------

create or replace function public.partner_invites_on_block()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.partner_invites
  where status = 'pending'
    and least(from_id, to_id) = least(new.blocker_id, new.blocked_id)
    and greatest(from_id, to_id) = greatest(new.blocker_id, new.blocked_id);
  return new;
end;
$$;

drop trigger if exists blocks_cancel_partner_invites on public.blocks;
create trigger blocks_cancel_partner_invites
  after insert on public.blocks
  for each row execute function public.partner_invites_on_block();

create or replace function public.partner_cleanup_on_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from public.partner_settings where user_id = new.id;
    delete from public.partner_area_log where user_id = new.id;
    delete from public.partner_invites where status = 'pending' and (from_id = new.id or to_id = new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_partner_cleanup on public.profiles;
create trigger profiles_partner_cleanup
  after update of deleted_at on public.profiles
  for each row execute function public.partner_cleanup_on_delete();

-- 8. Grants ------------------------------------------------------------------

revoke all on public.partner_areas from anon, authenticated;
revoke all on public.partner_settings from anon, authenticated;
revoke all on public.partner_invites from anon, authenticated;

-- Owners write their own row; updated_at is set by the trigger.
grant select, delete on public.partner_settings to authenticated;
-- I can read my own area picks (to show when I can change again), and nobody can write them.
revoke all on public.partner_area_log from public, anon, authenticated;
grant select on public.partner_area_log to authenticated;
grant insert (user_id, looking, city, area, sports, note) on public.partner_settings to authenticated;
grant update (looking, city, area, sports, note) on public.partner_settings to authenticated;
-- Invites are read-only to clients.
grant select on public.partner_invites to authenticated;

revoke all on function public.partner_settings_touch() from public, anon, authenticated;
revoke all on function public.partner_round_km(numeric) from public, anon, authenticated;
revoke all on function public.partner_area_km(text, text) from public, anon, authenticated;
revoke all on function public.partner_level_rank(text) from public, anon, authenticated;
revoke all on function public.partner_discoverable(uuid) from public, anon, authenticated;
revoke all on function public.partner_invites_on_block() from public, anon, authenticated;
revoke all on function public.partner_cleanup_on_delete() from public, anon, authenticated;
revoke all on function public.nearby_partners(text, boolean, integer) from public, anon;
revoke all on function public.my_partner_invites() from public, anon;
revoke all on function public.invite_partner(uuid) from public, anon;
revoke all on function public.respond_partner_invite(uuid, boolean) from public, anon;
revoke all on function public.cancel_partner_invite(uuid) from public, anon;
revoke all on function public.direct_chat_with(uuid) from public, anon;

grant execute on function public.nearby_partners(text, boolean, integer) to authenticated;
grant execute on function public.my_partner_invites() to authenticated;
grant execute on function public.invite_partner(uuid) to authenticated;
grant execute on function public.respond_partner_invite(uuid, boolean) to authenticated;
grant execute on function public.cancel_partner_invite(uuid) to authenticated;
grant execute on function public.direct_chat_with(uuid) to authenticated;

-- 9. Policies ----------------------------------------------------------------
-- partner_areas has no policy at all: clients cannot read it.

drop policy if exists partner_area_log_own on public.partner_area_log;
create policy partner_area_log_own on public.partner_area_log
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists partner_settings_own on public.partner_settings;
create policy partner_settings_own on public.partner_settings
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists partner_invites_select on public.partner_invites;
create policy partner_invites_select on public.partner_invites
for select to authenticated
using (from_id = auth.uid() or to_id = auth.uid());
