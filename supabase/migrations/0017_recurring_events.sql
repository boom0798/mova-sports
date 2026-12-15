-- Weekly recurring sessions and sessions whose date is still to be decided.
--
-- A weekly series is a set of ordinary events that share series_id, one per
-- week, numbered by series_index from 1. Each keeps its own RSVPs, waitlist and
-- check-in. A TBD event has date_tbd = true and keeps a stand-in starts_at (the
-- end of the target week) so sorting keeps working; the app never shows it.
-- Mirrors src/domain/series.ts.

alter table public.events
  add column if not exists series_id uuid,
  add column if not exists series_index integer,
  add column if not exists date_tbd boolean not null default false;

alter table public.events drop constraint if exists events_series_check;
alter table public.events
  add constraint events_series_check check (
    (series_id is null and series_index is null)
    or (series_id is not null and series_index is not null and series_index between 1 and 26)
  );

alter table public.events drop constraint if exists events_tbd_not_series_check;
alter table public.events
  add constraint events_tbd_not_series_check check (not (date_tbd and series_id is not null));

-- Lookups by series, and one session per week number.
create unique index if not exists events_series_idx on public.events (series_id, series_index)
  where series_id is not null;

-- A series id belongs to the host who first used it: nobody can slip a session
-- into someone else's series.
create or replace function public.guard_event_series()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.series_id is not null and exists (
    select 1 from public.events e
    where e.series_id = new.series_id and e.host_id <> new.host_id
  ) then
    raise exception 'That series belongs to another host.';
  end if;
  return new;
end;
$$;

drop trigger if exists events_series_guard on public.events;
create trigger events_series_guard
  before insert on public.events
  for each row execute function public.guard_event_series();

-- Column grants stay as they were: clients may update cover_url only (0005).
-- starts_at, date_tbd, series_id and series_index change only through the
-- functions below, which check that the caller is the host.
revoke update on public.events from anon, authenticated;
grant update (cover_url) on public.events to authenticated;

-- Host only: add p_weeks more weekly sessions after the last one. Returns the new ids.
create or replace function public.extend_series(p_series_id uuid, p_weeks integer)
returns setof uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last public.events;
  v_count integer;
  v_week integer;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to do that.';
  end if;
  if p_weeks is null or p_weeks < 1 or p_weeks > 12 then
    raise exception 'Add between 1 and 12 weeks at a time.';
  end if;
  select * into v_last
  from public.events
  where series_id = p_series_id
  order by series_index desc
  limit 1
  for update;
  if not found then
    raise exception 'That series is gone.';
  end if;
  if v_last.host_id <> auth.uid() then
    raise exception 'Only the host can add weeks to this series.';
  end if;
  select count(*) into v_count from public.events where series_id = p_series_id;
  if v_count + p_weeks > 26 then
    raise exception 'A weekly series can run up to 26 weeks. You can add % more.', greatest(0, 26 - v_count);
  end if;
  for v_week in 1..p_weeks loop
    insert into public.events (
      community_id, host_id, title, sport, city, description, starts_at, timezone,
      location_name, address, lat, lng, capacity, cover_url, skill_level, format,
      price_php, pricing_type, duration_minutes, series_id, series_index, date_tbd
    )
    values (
      v_last.community_id, v_last.host_id, v_last.title, v_last.sport, v_last.city, v_last.description,
      -- Same wall-clock time in the session's own time zone, one more week each time.
      ((v_last.starts_at at time zone v_last.timezone) + make_interval(days => 7 * v_week)) at time zone v_last.timezone,
      v_last.timezone, v_last.location_name, v_last.address, v_last.lat, v_last.lng, v_last.capacity,
      v_last.cover_url, v_last.skill_level, v_last.format, v_last.price_php, v_last.pricing_type,
      v_last.duration_minutes, p_series_id, v_last.series_index + v_week, false
    )
    returning id into v_id;
    return next v_id;
  end loop;
  return;
end;
$$;

-- Host only: give a TBD session its real start time and tell everyone who joined.
create or replace function public.set_event_date(p_event_id uuid, p_starts_at timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events;
  v_rsvp record;
begin
  if auth.uid() is null then
    raise exception 'Sign in to do that.';
  end if;
  select * into v_event from public.events where id = p_event_id for update;
  if not found then
    raise exception 'That session is gone.';
  end if;
  if v_event.host_id <> auth.uid() then
    raise exception 'Only the host can set the date.';
  end if;
  if not v_event.date_tbd then
    raise exception 'This session already has a date.';
  end if;
  if p_starts_at is null or p_starts_at < now() then
    raise exception 'Pick a time that has not passed yet.';
  end if;
  update public.events
  set starts_at = p_starts_at, date_tbd = false
  where id = p_event_id;
  for v_rsvp in
    select user_id from public.event_rsvps
    where event_id = p_event_id and status in ('going', 'waitlist') and user_id <> auth.uid()
  loop
    perform public.notify_user(
      v_rsvp.user_id,
      'date_set',
      'The date is set',
      v_event.title || ' is on ' || to_char(p_starts_at at time zone v_event.timezone, 'Dy Mon FMDD, FMHH12:MI AM') || '.',
      'date_set:' || p_event_id::text || ':' || v_rsvp.user_id::text
    );
  end loop;
end;
$$;

-- Check-in waits until the host sets the date. Same as 0002 plus the TBD check.
create or replace function public.check_in(p_event_id uuid, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.event_rsvps;
  v_name text;
  v_already boolean;
begin
  if auth.uid() is null then
    raise exception 'Sign in to do that.';
  end if;
  if not public.can_manage_event(p_event_id) then
    raise exception 'Only the host or a community moderator can check people in.';
  end if;
  if exists (select 1 from public.events where id = p_event_id and date_tbd) then
    raise exception 'Check-in opens once the host sets the date.';
  end if;
  if p_token !~ '^mova1\.[^.]+\.[^.]+\.[^.]+$' then
    raise exception 'That code is not an MOVA attendance code.';
  end if;
  select * into v_row
  from public.event_rsvps
  where event_id = p_event_id and attendance_token = p_token;
  if not found or v_row.status <> 'going' then
    raise exception 'This code does not match a player who is going.';
  end if;
  select display_name into v_name from public.profiles where id = v_row.user_id;
  select exists (
    select 1 from public.attendance where event_id = p_event_id and user_id = v_row.user_id
  ) into v_already;
  if not v_already then
    insert into public.attendance (event_id, user_id, checked_in_by)
    values (p_event_id, v_row.user_id, auth.uid());
  end if;
  return jsonb_build_object('already', v_already, 'display_name', v_name);
end;
$$;

revoke execute on function public.extend_series(uuid, integer) from public, anon;
revoke execute on function public.set_event_date(uuid, timestamptz) from public, anon;
revoke execute on function public.guard_event_series() from public, anon, authenticated;
grant execute on function public.extend_series(uuid, integer) to authenticated;
grant execute on function public.set_event_date(uuid, timestamptz) to authenticated;
grant execute on function public.check_in(uuid, text) to authenticated;
