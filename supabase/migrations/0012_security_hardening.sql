-- Security hardening from the Dec 2026 review. Apply after 0011.
--
-- 1. Push tokens and home location move off the public profiles table.
-- 2. QR check-in codes are no longer readable through event_rsvps.
-- 3. A priced session needs a paid payment before a seat is taken.
-- 4. Posts and events can only be put under a community their author belongs to.
-- 5. Deleting an account keeps money records (without the person) and unlists their courts.

-- 1. Private profile fields --------------------------------------------------

create table if not exists public.profile_private (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  push_opt_in boolean not null default false,
  expo_push_token text,
  home_lat double precision,
  home_lng double precision,
  updated_at timestamptz not null default now()
);

alter table public.profile_private enable row level security;

insert into public.profile_private (user_id, push_opt_in, expo_push_token, home_lat, home_lng)
select id, push_opt_in, expo_push_token, home_lat, home_lng
from public.profiles
where push_opt_in or expo_push_token is not null or home_lat is not null or home_lng is not null
on conflict (user_id) do nothing;

alter table public.profiles drop column if exists expo_push_token;
alter table public.profiles drop column if exists push_opt_in;
alter table public.profiles drop column if exists home_lat;
alter table public.profiles drop column if exists home_lng;

revoke all on public.profile_private from anon;
grant select, insert on public.profile_private to authenticated;
grant update (push_opt_in, expo_push_token, home_lat, home_lng, updated_at) on public.profile_private to authenticated;

drop policy if exists profile_private_own_select on public.profile_private;
create policy profile_private_own_select on public.profile_private
for select to authenticated using (user_id = auth.uid());

drop policy if exists profile_private_own_insert on public.profile_private;
create policy profile_private_own_insert on public.profile_private
for insert to authenticated with check (user_id = auth.uid());

drop policy if exists profile_private_own_update on public.profile_private;
create policy profile_private_own_update on public.profile_private
for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2. Attendance codes ---------------------------------------------------------

revoke select on public.event_rsvps from anon, authenticated;
grant select (event_id, user_id, status, waitlist_position, created_at, updated_at, priority)
  on public.event_rsvps to anon, authenticated;

-- The caller's own codes, for the QR on the session screen.
create or replace function public.my_attendance_tokens(p_event_ids uuid[])
returns table (event_id uuid, attendance_token text)
language sql
stable
security definer
set search_path = public
as $$
  select r.event_id, r.attendance_token
  from public.event_rsvps r
  where r.user_id = auth.uid()
    and r.status = 'going'
    and r.event_id = any (p_event_ids);
$$;
revoke all on function public.my_attendance_tokens(uuid[]) from public, anon;
grant execute on function public.my_attendance_tokens(uuid[]) to authenticated;

-- 3. Paid sessions ------------------------------------------------------------

-- Seat logic shared by rsvp_event and the payment confirmation. Not callable by clients.
create or replace function public.take_session_seat(p_event_id uuid, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_capacity integer;
  v_going integer;
  v_pos integer;
  v_row public.event_rsvps;
  v_title text;
begin
  select capacity, title into v_capacity, v_title
  from public.events
  where id = p_event_id
  for update;
  if not found then
    raise exception 'That session is gone.';
  end if;

  select * into v_row
  from public.event_rsvps
  where event_id = p_event_id and user_id = p_user and status in ('going', 'waitlist');
  if found then
    return jsonb_build_object('status', v_row.status, 'waitlist_position', v_row.waitlist_position);
  end if;

  select count(*) into v_going
  from public.event_rsvps
  where event_id = p_event_id and status = 'going';

  if v_going < v_capacity then
    insert into public.event_rsvps (event_id, user_id, status, waitlist_position, attendance_token, updated_at)
    values (
      p_event_id,
      p_user,
      'going',
      null,
      'mova1.' || p_event_id::text || '.' || p_user::text || '.' || encode(gen_random_bytes(9), 'hex'),
      now()
    )
    on conflict (event_id, user_id) do update
      set status = 'going',
          waitlist_position = null,
          attendance_token = excluded.attendance_token,
          updated_at = now()
    returning * into v_row;
  else
    select coalesce(max(waitlist_position), 0) + 1 into v_pos
    from public.event_rsvps
    where event_id = p_event_id and status = 'waitlist';
    insert into public.event_rsvps (event_id, user_id, status, waitlist_position, attendance_token, updated_at)
    values (p_event_id, p_user, 'waitlist', v_pos, null, now())
    on conflict (event_id, user_id) do update
      set status = 'waitlist',
          waitlist_position = excluded.waitlist_position,
          attendance_token = null,
          updated_at = now()
    returning * into v_row;
    perform public.notify_user(
      p_user,
      'waitlist',
      'You are on the waitlist',
      v_title || ' is full.',
      'waitlist:' || p_event_id::text || ':' || p_user::text
    );
  end if;

  return jsonb_build_object('status', v_row.status, 'waitlist_position', v_row.waitlist_position);
end;
$$;
revoke all on function public.take_session_seat(uuid, uuid) from public, anon, authenticated;

create or replace function public.rsvp_event(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_price integer;
  v_pricing text;
begin
  if v_uid is null then
    raise exception 'Sign in to do that.';
  end if;
  select price_php, pricing_type into v_price, v_pricing
  from public.events
  where id = p_event_id;
  if not found then
    raise exception 'That session is gone.';
  end if;
  if coalesce(v_pricing, 'free') <> 'free' and coalesce(v_price, 0) > 0
     and not exists (
       select 1 from public.payments p
       where p.user_id = v_uid
         and p.kind = 'session'
         and p.ref_id = p_event_id::text
         and p.status = 'paid'
     ) then
    raise exception 'This session is paid. Check out first.';
  end if;
  return public.take_session_seat(p_event_id, v_uid);
end;
$$;
grant execute on function public.rsvp_event(uuid) to authenticated;

-- Called by the checkout and webhook functions (service role) once a session payment is paid.
create or replace function public.confirm_session_payment(p_payment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'not allowed';
  end if;
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found or v_payment.kind <> 'session' then
    raise exception 'That is not a session payment.';
  end if;
  if v_payment.status <> 'paid' then
    raise exception 'That payment is not paid.';
  end if;
  return public.take_session_seat(v_payment.ref_id::uuid, v_payment.user_id);
end;
$$;
revoke all on function public.confirm_session_payment(uuid) from public, anon, authenticated;
grant execute on function public.confirm_session_payment(uuid) to service_role;

-- 4. Community membership for posts and events -------------------------------

create or replace function public.is_community_member(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.community_members m
    where m.community_id = p_community_id and m.user_id = auth.uid()
  );
$$;
grant execute on function public.is_community_member(uuid) to authenticated;

drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts
for insert to authenticated
with check (
  author_id = auth.uid()
  and moderation_status = 'visible'
  and (community_id is null or public.is_community_member(community_id))
);

drop policy if exists events_insert on public.events;
create policy events_insert on public.events
for insert to authenticated
with check (
  host_id = auth.uid()
  and (community_id is null or public.is_community_member(community_id))
);

-- 5. Account deletion ---------------------------------------------------------

-- Money records stay for the books; only the link to the person goes.
alter table public.payments alter column user_id drop not null;
alter table public.payments drop constraint if exists payments_user_id_fkey;
alter table public.payments add constraint payments_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete set null;

alter table public.orders alter column user_id drop not null;
alter table public.orders drop constraint if exists orders_user_id_fkey;
alter table public.orders add constraint orders_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete set null;

alter table public.tickets alter column user_id drop not null;
alter table public.tickets drop constraint if exists tickets_user_id_fkey;
alter table public.tickets add constraint tickets_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete set null;

alter table public.venue_bookings alter column user_id drop not null;
alter table public.venue_bookings drop constraint if exists venue_bookings_user_id_fkey;
alter table public.venue_bookings add constraint venue_bookings_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete set null;

-- A court whose owner left stops taking bookings but keeps its history.
alter table public.venues add column if not exists unlisted_at timestamptz;

drop policy if exists venues_read on public.venues;
create policy venues_read on public.venues
for select using (unlisted_at is null or owner_id = auth.uid());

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
  if v_venue.unlisted_at is not null then
    return 'That court is no longer taking bookings.';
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

create or replace function public.delete_user_data(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'not allowed';
  end if;
  -- Other people have a seat at an upcoming session this person hosts: they must cancel or hand it over first.
  if exists (
    select 1
    from public.events e
    join public.event_rsvps r on r.event_id = e.id
    where e.host_id = p_user
      and e.starts_at > now()
      and r.user_id <> p_user
      and r.status in ('going', 'waitlist')
  ) then
    raise exception 'You host an upcoming session that people have joined. Cancel it or hand it to another host before deleting your account.';
  end if;
  update public.profiles
  set deleted_at = now(),
      bio = ''
  where id = p_user;
  delete from public.profile_private where user_id = p_user;
  update public.venues set unlisted_at = now() where owner_id = p_user and unlisted_at is null;
  delete from public.follows where follower_id = p_user or followee_id = p_user;
  delete from public.blocks where blocker_id = p_user or blocked_id = p_user;
  delete from public.reactions where user_id = p_user;
  delete from public.comments where author_id = p_user;
  delete from public.messages where sender_id = p_user or recipient_id = p_user;
  delete from public.event_rsvps where user_id = p_user;
  delete from public.attendance where user_id = p_user;
  delete from public.community_members where user_id = p_user;
  update public.posts
  set moderation_status = 'hidden', body = '[deleted]'
  where author_id = p_user;
  delete from public.notifications where user_id = p_user;
  insert into public.account_deletions (user_id)
  values (p_user)
  on conflict (user_id) do update set deleted_at = now();
end;
$$;
revoke all on function public.delete_user_data(uuid) from public, anon, authenticated;
grant execute on function public.delete_user_data(uuid) to service_role;

-- 6. Provider payments ---------------------------------------------------------

-- Called by the payment webhook (service role) after it has verified the provider's signature.
-- Records the provider event, checks the amount, marks the payment paid and takes the court hour
-- or session seat, all in one transaction. A repeated provider event changes nothing.
create or replace function public.apply_provider_payment(
  p_payment_id uuid,
  p_provider_event_id text,
  p_amount_php numeric,
  p_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments;
  v_inserted integer;
  v_fulfilment text := 'none';
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'not allowed';
  end if;
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'Unknown payment.';
  end if;
  if upper(coalesce(p_currency, '')) <> 'PHP' or p_amount_php is null or p_amount_php <> v_payment.total then
    raise exception 'Amount does not match: expected % PHP, got % %.', v_payment.total, p_amount_php, p_currency;
  end if;
  insert into public.payment_events (provider_event_id, payment_id, status)
  values (p_provider_event_id, p_payment_id, 'paid')
  on conflict do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 or v_payment.status <> 'pending' then
    return jsonb_build_object('applied', false, 'duplicate', true, 'status', v_payment.status);
  end if;
  update public.payments set status = 'paid', simulated = false where id = p_payment_id;
  begin
    if v_payment.kind = 'venue' then
      perform public.confirm_court_booking(p_payment_id);
      v_fulfilment := 'booked';
    elsif v_payment.kind = 'session' then
      perform public.take_session_seat(v_payment.ref_id::uuid, v_payment.user_id);
      v_fulfilment := 'seated';
    end if;
  exception when others then
    -- Paid, but the hour or seat could not be taken (for example, someone else got it first).
    -- The payment stays paid so staff can refund it.
    v_fulfilment := 'failed: ' || sqlerrm;
  end;
  return jsonb_build_object('applied', true, 'duplicate', false, 'fulfilment', v_fulfilment);
end;
$$;
revoke all on function public.apply_provider_payment(uuid, text, numeric, text) from public, anon, authenticated;
grant execute on function public.apply_provider_payment(uuid, text, numeric, text) to service_role;
