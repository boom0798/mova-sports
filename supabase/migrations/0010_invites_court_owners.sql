-- Invite posts people can join, court owner accounts, and bookable court hours.
-- Row Level Security is enabled on every new table.
-- Court hours are wall-clock hours in Asia/Manila.

-- 1. Account type -----------------------------------------------------------

alter table public.profiles
  add column if not exists account_type text not null default 'player';
alter table public.profiles drop constraint if exists profiles_account_type_check;
alter table public.profiles
  add constraint profiles_account_type_check check (account_type in ('player', 'court_owner'));

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  wanted text;
begin
  wanted := lower(coalesce(new.raw_user_meta_data->>'username', ''));
  if wanted !~ '^[a-z0-9_]{3,20}$' then
    wanted := 'player_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  if exists (select 1 from public.profiles where username = wanted) then
    wanted := substr(wanted, 1, 15) || '_' || substr(replace(new.id::text, '-', ''), 1, 4);
  end if;
  insert into public.profiles (id, username, display_name, city, account_type)
  values (
    new.id,
    wanted,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), 'New player'),
    case
      when new.raw_user_meta_data->>'city' in ('davao', 'tagum') then new.raw_user_meta_data->>'city'
      else 'tagum'
    end,
    case
      when new.raw_user_meta_data->>'account_type' = 'court_owner' then 'court_owner'
      else 'player'
    end
  );
  return new;
end;
$$;

-- The account type is chosen at sign-up and cannot be switched from the client.
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    new.is_steward := old.is_steward;
    new.is_demo := old.is_demo;
    new.deleted_at := old.deleted_at;
    new.account_type := old.account_type;
  end if;
  return new;
end;
$$;

-- 2. Invite posts -----------------------------------------------------------

alter table public.posts
  add column if not exists invite_at timestamptz,
  add column if not exists invite_place text;

alter table public.posts drop constraint if exists posts_kind_check;
alter table public.posts
  add constraint posts_kind_check check (kind in ('note', 'activity', 'invite'));
alter table public.posts drop constraint if exists posts_invite_check;
alter table public.posts
  add constraint posts_invite_check
  check (kind <> 'invite' or (invite_at is not null and length(trim(coalesce(invite_place, ''))) >= 2));

create table if not exists public.post_joins (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

alter table public.post_joins enable row level security;
grant select, insert, delete on public.post_joins to authenticated;

drop policy if exists post_joins_select on public.post_joins;
create policy post_joins_select on public.post_joins
for select to authenticated
using (exists (select 1 from public.posts p where p.id = post_id));

drop policy if exists post_joins_insert on public.post_joins;
create policy post_joins_insert on public.post_joins
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.posts p
    where p.id = post_id
      and p.kind = 'invite'
      and p.moderation_status = 'visible'
      and p.author_id <> auth.uid()
      and p.invite_at > now()
      and not public.are_blocked(p.author_id, auth.uid())
  )
);

drop policy if exists post_joins_delete on public.post_joins;
create policy post_joins_delete on public.post_joins
for delete to authenticated
using (user_id = auth.uid());

create or replace function public.notify_post_join()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_author uuid;
  v_body text;
  v_name text;
begin
  select author_id, left(body, 90) into v_author, v_body from public.posts where id = new.post_id;
  select display_name into v_name from public.profiles where id = new.user_id;
  if v_author is not null and v_author <> new.user_id then
    perform public.notify_user(
      v_author, 'invite', coalesce(v_name, 'Someone') || ' is joining you', coalesce(v_body, ''),
      'invite:' || new.post_id::text || ':' || new.user_id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists post_joins_notify on public.post_joins;
create trigger post_joins_notify
  after insert on public.post_joins
  for each row execute function public.notify_post_join();

-- 3. Courts owned by court owner accounts ------------------------------------

alter table public.venues
  add column if not exists owner_id uuid references public.profiles (id) on delete set null,
  add column if not exists address text not null default '',
  add column if not exists open_hour integer not null default 6,
  add column if not exists close_hour integer not null default 22;
alter table public.venues drop constraint if exists venues_hours_check;
alter table public.venues
  add constraint venues_hours_check check (open_hour >= 0 and close_hour <= 24 and close_hour > open_hour);
-- Rows an owner creates are real listings. Seed scripts set is_demo themselves.
alter table public.venues alter column is_demo set default false;

grant insert (name, city, sports, hours, price_per_hour, pricing_type, cover_url, blurb, owner_id, address, open_hour, close_hour)
  on public.venues to authenticated;
grant update (name, city, sports, hours, price_per_hour, pricing_type, cover_url, blurb, address, open_hour, close_hour)
  on public.venues to authenticated;

drop policy if exists venues_owner_insert on public.venues;
create policy venues_owner_insert on public.venues
for insert to authenticated
with check (
  owner_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_type = 'court_owner')
);

drop policy if exists venues_owner_update on public.venues;
create policy venues_owner_update on public.venues
for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create table if not exists public.venue_closures (
  venue_id uuid not null references public.venues (id) on delete cascade,
  day date not null,
  hour integer not null check (hour >= 0 and hour < 24),
  created_at timestamptz not null default now(),
  primary key (venue_id, day, hour)
);

alter table public.venue_closures enable row level security;
grant select on public.venue_closures to anon, authenticated;
grant insert, delete on public.venue_closures to authenticated;

drop policy if exists closures_read on public.venue_closures;
create policy closures_read on public.venue_closures for select using (true);

drop policy if exists closures_owner_insert on public.venue_closures;
create policy closures_owner_insert on public.venue_closures
for insert to authenticated
with check (exists (select 1 from public.venues v where v.id = venue_id and v.owner_id = auth.uid()));

drop policy if exists closures_owner_delete on public.venue_closures;
create policy closures_owner_delete on public.venue_closures
for delete to authenticated
using (exists (select 1 from public.venues v where v.id = venue_id and v.owner_id = auth.uid()));

-- 4. Bookings by day and hour -------------------------------------------------

alter table public.venue_bookings
  add column if not exists day date,
  add column if not exists hour integer;
update public.venue_bookings
set day = (starts_at at time zone 'Asia/Manila')::date,
    hour = extract(hour from starts_at at time zone 'Asia/Manila')::integer
where day is null;
alter table public.venue_bookings alter column day set not null;
alter table public.venue_bookings alter column hour set not null;
create index if not exists venue_bookings_day_idx on public.venue_bookings (venue_id, day) where status = 'confirmed';

alter table public.payments
  add column if not exists slot_day date,
  add column if not exists slot_hour integer;

drop policy if exists bookings_owner_read on public.venue_bookings;
create policy bookings_owner_read on public.venue_bookings
for select to authenticated
using (exists (select 1 from public.venues v where v.id = venue_id and v.owner_id = auth.uid()));

-- Taken hours for one court and day, without saying who booked them.
create or replace function public.court_day(p_venue_id uuid, p_day date)
returns table (hour integer, hours integer)
language sql
stable
security definer
set search_path = public
as $$
  select b.hour, b.hours
  from public.venue_bookings b
  where b.venue_id = p_venue_id and b.day = p_day and b.status = 'confirmed';
$$;
grant execute on function public.court_day(uuid, date) to anon, authenticated;

-- Why a request cannot be booked, or null when every hour in it is open.
-- Mirrors bookingProblem in src/domain/courts.ts.
create or replace function public.court_slot_problem(p_venue_id uuid, p_day date, p_hour integer, p_hours integer)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_venue public.venues;
  v_now timestamp := now() at time zone 'Asia/Manila';
begin
  select * into v_venue from public.venues where id = p_venue_id;
  if not found then
    return 'That court is gone.';
  end if;
  if p_hours is null or p_hours < 1 or p_hour is null or p_day is null then
    return 'Pick a start time and how many hours.';
  end if;
  if p_hour < v_venue.open_hour or p_hour + p_hours > v_venue.close_hour then
    return 'That time is outside the court hours.';
  end if;
  if p_day < v_now::date or (p_day = v_now::date and p_hour <= extract(hour from v_now)::integer) then
    return 'That time has already passed.';
  end if;
  if exists (
    select 1 from public.venue_bookings b
    where b.venue_id = p_venue_id and b.day = p_day and b.status = 'confirmed'
      and b.hour < p_hour + p_hours and p_hour < b.hour + b.hours
  ) then
    return 'That time is already booked. Pick another time.';
  end if;
  if exists (
    select 1 from public.venue_closures c
    where c.venue_id = p_venue_id and c.day = p_day and c.hour >= p_hour and c.hour < p_hour + p_hours
  ) then
    return 'The owner closed that time. Pick another time.';
  end if;
  return null;
end;
$$;
grant execute on function public.court_slot_problem(uuid, date, integer, integer) to anon, authenticated;

-- Called by the checkout function with the service role once a payment is paid.
-- The venue row is locked so two payments cannot take the same hour.
create or replace function public.confirm_court_booking(p_payment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments;
  v_venue public.venues;
  v_hours integer;
  v_problem text;
  v_id uuid;
  v_name text;
begin
  select * into v_payment from public.payments where id = p_payment_id and kind = 'venue';
  if not found or v_payment.slot_day is null or v_payment.slot_hour is null then
    raise exception 'That payment has no court slot.';
  end if;
  select id into v_id from public.venue_bookings where payment_id = p_payment_id limit 1;
  if found then
    return jsonb_build_object('booking_id', v_id, 'duplicate', true);
  end if;
  select * into v_venue from public.venues where id = v_payment.ref_id::uuid for update;
  if not found then
    raise exception 'That court is gone.';
  end if;
  v_hours := case when v_venue.pricing_type = 'per_hour' then greatest(1, coalesce(v_payment.quantity, 1)) else 1 end;
  v_problem := public.court_slot_problem(v_venue.id, v_payment.slot_day, v_payment.slot_hour, v_hours);
  if v_problem is not null then
    raise exception '%', v_problem;
  end if;
  insert into public.venue_bookings (venue_id, user_id, hours, starts_at, day, hour, payment_id, status)
  values (
    v_venue.id, v_payment.user_id, v_hours,
    (v_payment.slot_day + make_interval(hours => v_payment.slot_hour)) at time zone 'Asia/Manila',
    v_payment.slot_day, v_payment.slot_hour, p_payment_id, 'confirmed'
  )
  returning id into v_id;
  if v_venue.owner_id is not null and v_venue.owner_id <> v_payment.user_id then
    select display_name into v_name from public.profiles where id = v_payment.user_id;
    perform public.notify_user(
      v_venue.owner_id, 'booking', 'New court booking',
      coalesce(v_name, 'A player') || ' booked ' || v_venue.name || ' on ' || v_payment.slot_day::text || ' at ' || v_payment.slot_hour::text || ':00.',
      'booking:' || p_payment_id::text
    );
  end if;
  return jsonb_build_object('booking_id', v_id, 'duplicate', false);
end;
$$;
revoke all on function public.confirm_court_booking(uuid) from public, anon, authenticated;
grant execute on function public.confirm_court_booking(uuid) to service_role;

-- The booker or the court owner can cancel. Money is returned by the payment
-- provider through the trusted server; this only records the status.
create or replace function public.cancel_court_booking(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_booking public.venue_bookings;
  v_venue public.venues;
  v_name text;
begin
  if v_uid is null then
    raise exception 'Sign in to do that.';
  end if;
  select * into v_booking from public.venue_bookings where id = p_booking_id for update;
  if not found then
    raise exception 'That booking is gone.';
  end if;
  select * into v_venue from public.venues where id = v_booking.venue_id;
  if v_booking.user_id <> v_uid and coalesce(v_venue.owner_id <> v_uid, true) then
    raise exception 'That booking is not yours to cancel.';
  end if;
  if v_booking.status = 'cancelled' then
    return;
  end if;
  update public.venue_bookings set status = 'cancelled' where id = p_booking_id;
  update public.payments set status = 'refunded' where id = v_booking.payment_id and status = 'paid';
  if v_venue.owner_id = v_uid and v_booking.user_id <> v_uid then
    perform public.notify_user(
      v_booking.user_id, 'booking', 'Your court booking was cancelled',
      v_venue.name || ' on ' || v_booking.day::text || ' at ' || v_booking.hour::text || ':00.',
      'booking-cancel:' || p_booking_id::text
    );
  elsif v_venue.owner_id is not null then
    select display_name into v_name from public.profiles where id = v_uid;
    perform public.notify_user(
      v_venue.owner_id, 'booking', 'A booking was cancelled',
      coalesce(v_name, 'A player') || ' cancelled ' || v_venue.name || ' on ' || v_booking.day::text || ' at ' || v_booking.hour::text || ':00.',
      'booking-cancel:' || p_booking_id::text
    );
  end if;
end;
$$;
grant execute on function public.cancel_court_booking(uuid) to authenticated;
