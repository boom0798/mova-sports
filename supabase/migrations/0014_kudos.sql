-- Kudos after a session: players who were there thank each other.
-- Three kinds, one of each per giver, receiver and session. Kudos open when a session starts and close 14 days later.

create table if not exists public.kudos (
  event_id uuid not null references public.events (id) on delete cascade,
  giver_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('on_time', 'good_sport', 'team_player')),
  created_at timestamptz not null default now(),
  primary key (event_id, giver_id, receiver_id, kind),
  constraint kudos_not_self check (giver_id <> receiver_id)
);

create index if not exists kudos_receiver_idx on public.kudos (receiver_id);

-- Whether someone was at a session: marked going, or checked in.
create or replace function public.was_at_event(p_event_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.event_rsvps r where r.event_id = p_event_id and r.user_id = p_user_id and r.status = 'going')
      or exists (select 1 from public.attendance a where a.event_id = p_event_id and a.user_id = p_user_id);
$$;

-- Why the caller can't give kudos for a session, or null when they can.
create or replace function public.kudos_status(p_event_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then 'signed_out'
    when e.id is null then 'missing'
    when e.starts_at > now() then 'not_started'
    when e.starts_at < now() - interval '14 days' then 'closed'
    when not public.was_at_event(e.id, auth.uid()) then 'not_there'
    else null
  end
  from (select 1) as one
  left join public.events e on e.id = p_event_id;
$$;

-- The other players at a session, with the kudos the caller already gave them. Empty unless the caller was there.
create or replace function public.kudos_roster(p_event_id uuid)
returns table (user_id uuid, display_name text, username text, avatar_color text, given text[])
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.display_name, p.username, p.avatar_color,
    coalesce(array(
      select k.kind from public.kudos k
      where k.event_id = p_event_id and k.giver_id = auth.uid() and k.receiver_id = p.id
      order by k.kind
    ), '{}')
  from public.profiles p
  where public.was_at_event(p_event_id, auth.uid())
    and p.id <> auth.uid()
    and p.deleted_at is null
    and public.was_at_event(p_event_id, p.id)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = p.id) or (b.blocker_id = p.id and b.blocked_id = auth.uid())
    )
  order by p.display_name;
$$;

-- Totals for a profile: a row per kind, and on every row how many different players gave any kudos.
-- Counts only, never who gave what.
create or replace function public.kudos_summary(p_user_id uuid)
returns table (kind text, total bigint, givers bigint)
language sql
stable
security definer
set search_path = public
as $$
  select k.kind, count(*),
    (select count(distinct g.giver_id) from public.kudos g where g.receiver_id = p_user_id)
  from public.kudos k
  where k.receiver_id = p_user_id
  group by k.kind;
$$;

alter table public.kudos enable row level security;

revoke all on public.kudos from anon, authenticated;
grant select, insert, delete on public.kudos to authenticated;

drop policy if exists kudos_select_own on public.kudos;
create policy kudos_select_own on public.kudos
for select to authenticated
using (giver_id = auth.uid());

drop policy if exists kudos_insert_own on public.kudos;
create policy kudos_insert_own on public.kudos
for insert to authenticated
with check (
  giver_id = auth.uid()
  and receiver_id <> auth.uid()
  and public.kudos_status(event_id) is null
  and public.was_at_event(event_id, receiver_id)
);

drop policy if exists kudos_delete_own on public.kudos;
create policy kudos_delete_own on public.kudos
for delete to authenticated
using (giver_id = auth.uid() and public.kudos_status(event_id) is null);

revoke all on function public.was_at_event(uuid, uuid) from public, anon;
revoke all on function public.kudos_status(uuid) from public, anon;
revoke all on function public.kudos_roster(uuid) from public, anon;
grant execute on function public.was_at_event(uuid, uuid) to authenticated;
grant execute on function public.kudos_status(uuid) to authenticated;
grant execute on function public.kudos_roster(uuid) to authenticated;
grant execute on function public.kudos_summary(uuid) to anon, authenticated;
