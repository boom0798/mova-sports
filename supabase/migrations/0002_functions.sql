-- Server-side rules. RSVP capacity, waitlist promotion, check-in, and
-- account purge run here so the client cannot race them.
-- Mirrors src/domain/rsvp.ts and src/domain/rankings.ts.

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
  insert into public.profiles (id, username, display_name, city)
  values (
    new.id,
    wanted,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), 'New player'),
    case
      when new.raw_user_meta_data->>'city' in ('davao', 'tagum') then new.raw_user_meta_data->>'city'
      else 'davao'
    end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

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
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();

create or replace function public.are_blocked(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function public.can_manage_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.events e
    where e.id = p_event_id
      and (
        e.host_id = auth.uid()
        or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward)
        or (
          e.community_id is not null
          and exists (
            select 1 from public.community_members m
            where m.community_id = e.community_id
              and m.user_id = auth.uid()
              and m.role in ('owner', 'moderator')
          )
        )
      )
  );
$$;

create or replace function public.can_moderate()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward)
    or exists (
      select 1 from public.community_members m
      where m.user_id = auth.uid() and m.role in ('owner', 'moderator')
    );
$$;

create or replace function public.notify_user(
  p_user uuid,
  p_type text,
  p_title text,
  p_body text,
  p_key text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (user_id, type, title, body, idempotency_key)
  values (p_user, p_type, p_title, p_body, p_key)
  on conflict (idempotency_key) do nothing;
end;
$$;

create or replace function public.rsvp_event(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_capacity integer;
  v_going integer;
  v_pos integer;
  v_row public.event_rsvps;
  v_title text;
begin
  if v_uid is null then
    raise exception 'Sign in to do that.';
  end if;
  select capacity, title into v_capacity, v_title
  from public.events
  where id = p_event_id
  for update;
  if not found then
    raise exception 'That session is gone.';
  end if;

  select * into v_row
  from public.event_rsvps
  where event_id = p_event_id and user_id = v_uid and status in ('going', 'waitlist');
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
      v_uid,
      'going',
      null,
      'mova1.' || p_event_id::text || '.' || v_uid::text || '.' || encode(gen_random_bytes(9), 'hex'),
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
    values (p_event_id, v_uid, 'waitlist', v_pos, null, now())
    on conflict (event_id, user_id) do update
      set status = 'waitlist',
          waitlist_position = excluded.waitlist_position,
          attendance_token = null,
          updated_at = now()
    returning * into v_row;
    perform public.notify_user(
      v_uid,
      'waitlist',
      'You are on the waitlist',
      v_title || ' is full.',
      'waitlist:' || p_event_id::text || ':' || v_uid::text
    );
  end if;

  return jsonb_build_object('status', v_row.status, 'waitlist_position', v_row.waitlist_position);
end;
$$;

create or replace function public.cancel_rsvp(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.event_rsvps;
  v_next public.event_rsvps;
  v_title text;
begin
  if v_uid is null then
    raise exception 'Sign in to do that.';
  end if;
  perform 1 from public.events where id = p_event_id for update;
  select title into v_title from public.events where id = p_event_id;
  select * into v_row from public.event_rsvps
  where event_id = p_event_id and user_id = v_uid and status in ('going', 'waitlist');
  if not found then
    raise exception 'You do not have an active RSVP.';
  end if;

  update public.event_rsvps
  set status = 'cancelled', waitlist_position = null, attendance_token = null, updated_at = now()
  where event_id = p_event_id and user_id = v_uid;

  if v_row.status = 'going' then
    select * into v_next
    from public.event_rsvps
    where event_id = p_event_id and status = 'waitlist'
    order by waitlist_position asc
    limit 1
    for update;
    if found then
      update public.event_rsvps
      set status = 'going',
          waitlist_position = null,
          attendance_token = 'mova1.' || p_event_id::text || '.' || v_next.user_id::text || '.' || encode(gen_random_bytes(9), 'hex'),
          updated_at = now()
      where event_id = p_event_id and user_id = v_next.user_id;
      perform public.notify_user(
        v_next.user_id,
        'promoted',
        'A spot opened',
        'You are going to ' || coalesce(v_title, 'the session') || '.',
        'promoted:' || p_event_id::text || ':' || v_next.user_id::text
      );
    end if;
  end if;

  return jsonb_build_object('status', 'cancelled', 'promoted', v_next.user_id);
end;
$$;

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

create or replace function public.mark_attended(p_event_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text;
begin
  select attendance_token into v_token
  from public.event_rsvps
  where event_id = p_event_id and user_id = p_user_id and status = 'going';
  if v_token is null then
    raise exception 'That player is not marked going.';
  end if;
  return public.check_in(p_event_id, v_token);
end;
$$;

create or replace function public.attendance_board(p_sport text, p_city text)
returns table (
  user_id uuid,
  display_name text,
  username text,
  sessions bigint,
  is_demo boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.display_name, p.username, count(distinct a.event_id)::bigint, p.is_demo
  from public.attendance a
  join public.events e on e.id = a.event_id
  join public.profiles p on p.id = a.user_id
  where e.sport = p_sport
    and e.city = p_city
    and p.deleted_at is null
    and p.profile_visibility = 'public'
  group by p.id, p.display_name, p.username, p.is_demo
  order by count(distinct a.event_id) desc, p.display_name asc;
$$;

create or replace function public.event_roster(p_event_id uuid)
returns table (
  user_id uuid,
  display_name text,
  username text,
  status text,
  waitlist_position integer,
  checked_in boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    r.user_id,
    p.display_name,
    p.username,
    r.status,
    r.waitlist_position,
    exists (
      select 1 from public.attendance a
      where a.event_id = r.event_id and a.user_id = r.user_id
    ) as checked_in
  from public.event_rsvps r
  join public.profiles p on p.id = r.user_id
  where r.event_id = p_event_id
    and r.status in ('going', 'waitlist')
    and (
      r.status = 'going'
      or r.user_id = auth.uid()
      or public.can_manage_event(p_event_id)
    )
  order by r.waitlist_position nulls first, p.display_name;
$$;

create or replace function public.leave_community(p_community_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_owners integer;
begin
  if auth.uid() is null then
    raise exception 'Sign in to do that.';
  end if;
  select role into v_role
  from public.community_members
  where community_id = p_community_id and user_id = auth.uid();
  if v_role is null then
    return;
  end if;
  if v_role = 'owner' then
    select count(*) into v_owners
    from public.community_members
    where community_id = p_community_id and role = 'owner';
    if v_owners < 2 then
      raise exception 'Name another owner before you leave.';
    end if;
  end if;
  delete from public.community_members
  where community_id = p_community_id and user_id = auth.uid();
end;
$$;

create or replace function public.set_member_role(p_community_id uuid, p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor text;
  v_owners integer;
  v_target text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to do that.';
  end if;
  select role into v_actor
  from public.community_members
  where community_id = p_community_id and user_id = auth.uid();
  if v_actor <> 'owner' and not exists (select 1 from public.profiles where id = auth.uid() and is_steward) then
    raise exception 'Only an owner can change roles.';
  end if;
  select role into v_target
  from public.community_members
  where community_id = p_community_id and user_id = p_user_id;
  if v_target is null then
    raise exception 'That person is not a member.';
  end if;
  select count(*) into v_owners
  from public.community_members
  where community_id = p_community_id and role = 'owner';
  if v_target = 'owner' and v_owners < 2 and p_role <> 'owner' then
    raise exception 'The community needs an owner.';
  end if;
  if p_role = 'remove' then
    delete from public.community_members
    where community_id = p_community_id and user_id = p_user_id;
  elsif p_role in ('owner', 'moderator', 'member') then
    update public.community_members
    set role = p_role
    where community_id = p_community_id and user_id = p_user_id;
  else
    raise exception 'Unknown role.';
  end if;
end;
$$;

create or replace function public.list_reports()
returns table (
  id uuid,
  reporter_id uuid,
  target_type text,
  target_id uuid,
  reason text,
  details text,
  status text,
  created_at timestamptz,
  reporter_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select r.id, r.reporter_id, r.target_type, r.target_id, r.reason, r.details, r.status, r.created_at, p.display_name
  from public.reports r
  join public.profiles p on p.id = r.reporter_id
  where r.reporter_id = auth.uid()
    or exists (select 1 from public.profiles me where me.id = auth.uid() and me.is_steward)
    or (
      r.target_type = 'post' and exists (
        select 1 from public.posts post
        join public.community_members m on m.community_id = post.community_id
        where post.id = r.target_id and m.user_id = auth.uid() and m.role in ('owner', 'moderator')
      )
    )
    or (
      r.target_type = 'community' and exists (
        select 1 from public.community_members m
        where m.community_id = r.target_id and m.user_id = auth.uid() and m.role in ('owner', 'moderator')
      )
    );
$$;

create or replace function public.resolve_report(p_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report public.reports;
  v_allowed boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Sign in to do that.';
  end if;
  if p_action not in ('hide', 'dismiss') then
    raise exception 'Unknown action.';
  end if;
  select * into v_report from public.reports where id = p_id;
  if not found then
    raise exception 'That report is gone.';
  end if;
  if exists (select 1 from public.profiles me where me.id = auth.uid() and me.is_steward) then
    v_allowed := true;
  elsif v_report.target_type = 'post' then
    select exists (
      select 1 from public.posts post
      join public.community_members m on m.community_id = post.community_id
      where post.id = v_report.target_id and m.user_id = auth.uid() and m.role in ('owner', 'moderator')
    ) into v_allowed;
  end if;
  if not v_allowed then
    raise exception 'You cannot resolve this report.';
  end if;
  update public.reports
  set status = case when p_action = 'hide' then 'hidden' else 'dismissed' end,
      resolved_at = now(),
      resolved_by = auth.uid()
  where id = p_id;
  if p_action = 'hide' and v_report.target_type = 'post' then
    update public.posts set moderation_status = 'hidden' where id = v_report.target_id;
  end if;
  insert into public.moderation_actions (actor_id, target_type, target_id, action, reason)
  values (auth.uid(), v_report.target_type, v_report.target_id, p_action, v_report.reason);
end;
$$;

create or replace function public.can_message(recipient uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = recipient
      and p.allow_messages
      and p.deleted_at is null
      and p.id <> auth.uid()
      and not public.are_blocked(auth.uid(), recipient)
      and p.profile_visibility in ('public', 'members')
  );
$$;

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
  update public.profiles
  set deleted_at = now(),
      bio = '',
      expo_push_token = null,
      push_opt_in = false
  where id = p_user;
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
