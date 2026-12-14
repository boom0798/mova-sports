-- Security checks for migrations 0011 and 0012. Runs against a database with every
-- migration applied (see supabase/tests/README.md). Each check raises on failure.
\set ON_ERROR_STOP on
set client_min_messages = warning;

-- Fixtures, as the database owner.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'owner@test', '{"username":"t_owner"}'),
  ('00000000-0000-0000-0000-00000000000b', 'member@test', '{"username":"t_member"}'),
  ('00000000-0000-0000-0000-00000000000c', 'outsider@test', '{"username":"t_outsider"}'),
  ('00000000-0000-0000-0000-00000000000d', 'courtowner@test', '{"username":"t_court","account_type":"court_owner"}');
insert into public.communities (id, name, city, sport, description, created_by)
values ('10000000-0000-0000-0000-000000000001', 'Test club', 'tagum', 'pickleball', '', '00000000-0000-0000-0000-00000000000a');
insert into public.community_members (community_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'member');
insert into public.events (id, community_id, host_id, title, sport, city, starts_at, location_name, capacity, price_php, pricing_type)
values
  ('20000000-0000-0000-0000-000000000001', null, '00000000-0000-0000-0000-00000000000a', 'Paid open play', 'pickleball', 'tagum', now() + interval '2 days', 'Court', 8, 150, 'per_person'),
  ('20000000-0000-0000-0000-000000000002', null, '00000000-0000-0000-0000-00000000000a', 'Free run', 'running', 'tagum', now() + interval '2 days', 'Park', 8, null, 'free');
insert into public.profile_private (user_id, push_opt_in, expo_push_token, home_lat, home_lng)
values ('00000000-0000-0000-0000-00000000000b', true, 'ExponentPushToken[secret]', 7.4, 125.8);
insert into public.venues (id, name, city, sports, hours, price_per_hour, blurb, owner_id)
values ('30000000-0000-0000-0000-000000000001', 'Test court', 'tagum', '{pickleball}', '6-22', 300, '', '00000000-0000-0000-0000-00000000000d');

create or replace function pg_temp.act_as(p_user text) returns void language plpgsql as $$
begin
  if p_user is null then
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claim.role', 'anon', true);
    execute 'set local role anon';
  elsif p_user = 'service' then
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claim.role', 'service_role', true);
    execute 'set local role service_role';
  else
    perform set_config('request.jwt.claim.sub', p_user, true);
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    execute 'set local role authenticated';
  end if;
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

-- 0011: a non-member cannot change roles.
begin;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform public.set_member_role('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'owner');
  raise exception 'FAIL: outsider changed a role';
exception when others then
  if sqlerrm like 'FAIL%' then raise; end if;
end $$;
rollback;

-- 1. Nobody else can read push tokens or home location.
begin;
select pg_temp.act_as(null);
do $$ begin
  perform count(*) from public.profile_private;
  raise exception 'FAIL: anon read profile_private';
exception when insufficient_privilege then null;
end $$;
rollback;
begin;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
do $$ begin
  if (select count(*) from public.profile_private) <> 0 then raise exception 'FAIL: saw another user''s private fields'; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles'
             and column_name in ('expo_push_token', 'home_lat', 'home_lng', 'push_opt_in')) then
    raise exception 'FAIL: private columns still on profiles';
  end if;
end $$;
rollback;
begin;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
do $$ begin
  if (select expo_push_token from public.profile_private) <> 'ExponentPushToken[secret]' then raise exception 'FAIL: owner cannot read own token'; end if;
  update public.profile_private set push_opt_in = false where user_id = auth.uid();
end $$;
rollback;

-- 3. A priced session needs a paid payment; a free one does not.
begin;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform public.rsvp_event('20000000-0000-0000-0000-000000000001');
  raise exception 'FAIL: joined a paid session without paying';
exception when others then
  if sqlerrm like 'FAIL%' then raise; end if;
end $$;
do $$ begin
  if public.rsvp_event('20000000-0000-0000-0000-000000000002')->>'status' <> 'going' then raise exception 'FAIL: free RSVP'; end if;
end $$;
rollback;
begin;
insert into public.payments (id, user_id, status, kind, ref_id, subtotal, fee, total)
values ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 'paid', 'session', '20000000-0000-0000-0000-000000000001', 150, 11, 161);
select pg_temp.act_as('service');
do $$ begin
  if public.confirm_session_payment('40000000-0000-0000-0000-000000000001')->>'status' <> 'going' then raise exception 'FAIL: paid player not seated'; end if;
end $$;
rollback;

-- 2. Attendance codes are not readable through the table, only one's own through the function.
begin;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
do $$ begin perform public.rsvp_event('20000000-0000-0000-0000-000000000002'); end $$;
do $$ begin
  if (select count(*) from public.my_attendance_tokens(array['20000000-0000-0000-0000-000000000002'::uuid])) <> 1 then
    raise exception 'FAIL: own token missing';
  end if;
end $$;
select pg_temp.act_as(null);
do $$ begin
  perform attendance_token from public.event_rsvps;
  raise exception 'FAIL: anon read attendance tokens';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  if (select count(*) from public.event_rsvps where status = 'going') <> 1 then raise exception 'FAIL: roster columns not readable'; end if;
end $$;
rollback;

-- 4. Posts and events only go under a community you belong to.
begin;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
do $$ begin
  insert into public.events (community_id, host_id, title, sport, city, starts_at, location_name, capacity)
  values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'Fake', 'pickleball', 'tagum', now() + interval '1 day', 'X', 4);
  raise exception 'FAIL: outsider hosted under a community';
exception when insufficient_privilege then null;
end $$;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
do $$ begin
  insert into public.events (community_id, host_id, title, sport, city, starts_at, location_name, capacity)
  values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'Real', 'pickleball', 'tagum', now() + interval '1 day', 'X', 4);
end $$;
rollback;

-- 5. Deleting an account: blocked while hosting a joined session; keeps payments; unlists courts.
begin;
insert into public.event_rsvps (event_id, user_id, status) values ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', 'going');
select pg_temp.act_as('service');
do $$ begin
  perform public.delete_user_data('00000000-0000-0000-0000-00000000000a');
  raise exception 'FAIL: deleted a host with players';
exception when others then
  if sqlerrm like 'FAIL%' then raise; end if;
end $$;
rollback;
begin;
insert into public.payments (id, user_id, status, kind, ref_id, subtotal, fee, total)
values ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000d', 'paid', 'plus', 'plus', 99, 0, 99);
select pg_temp.act_as('service');
select public.delete_user_data('00000000-0000-0000-0000-00000000000d');
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-00000000000d';
do $$ begin
  if not exists (select 1 from public.payments where id = '40000000-0000-0000-0000-000000000002' and user_id is null) then
    raise exception 'FAIL: payment record lost on account deletion';
  end if;
  if exists (select 1 from public.venues where id = '30000000-0000-0000-0000-000000000001' and unlisted_at is null) then
    raise exception 'FAIL: deleted owner''s court still listed';
  end if;
  if public.court_slot_problem('30000000-0000-0000-0000-000000000001', (now() + interval '3 days')::date, 10, 1) is null then
    raise exception 'FAIL: unlisted court still bookable';
  end if;
end $$;
rollback;

-- 6. Provider payments: amount must match, a repeated event is a no-op, a paid session seats the player.
begin;
insert into public.payments (id, user_id, status, kind, ref_id, subtotal, fee, total)
values ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000c', 'pending', 'session', '20000000-0000-0000-0000-000000000001', 150, 11, 161);
select pg_temp.act_as('service');
do $$ begin
  perform public.apply_provider_payment('40000000-0000-0000-0000-000000000003', 'evt_1', 1, 'PHP');
  raise exception 'FAIL: accepted a wrong amount';
exception when others then
  if sqlerrm like 'FAIL%' then raise; end if;
end $$;
do $$ declare r jsonb; begin
  r := public.apply_provider_payment('40000000-0000-0000-0000-000000000003', 'evt_1', 161, 'PHP');
  if r->>'fulfilment' <> 'seated' then raise exception 'FAIL: paid session not seated: %', r; end if;
  r := public.apply_provider_payment('40000000-0000-0000-0000-000000000003', 'evt_1', 161, 'PHP');
  if (r->>'duplicate')::boolean is not true then raise exception 'FAIL: repeated event applied twice'; end if;
end $$;
reset role;
do $$ begin
  if (select status from public.payments where id = '40000000-0000-0000-0000-000000000003') <> 'paid' then raise exception 'FAIL: payment not paid'; end if;
end $$;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform public.apply_provider_payment('40000000-0000-0000-0000-000000000003', 'evt_2', 161, 'PHP');
  raise exception 'FAIL: a player called the provider payment function';
exception when others then
  if sqlerrm like 'FAIL%' then raise; end if;
end $$;
rollback;

select 'security checks passed';
