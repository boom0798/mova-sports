-- In-app chat: direct chats between matched players, session (event) chats and group (community) chats.
-- Row Level Security is enabled on every new table.
--
-- Who may read and post:
--   direct  the two participants, and only while neither has blocked the other
--   event   the host and players whose RSVP status is 'going'
--   group   community members, any role
-- Messages from someone I blocked, or who blocked me, are never returned to me.
--
-- Clients cannot create direct chats or add participants. A later migration adds a
-- security-definer function that opens a direct chat when two players match.
-- Session and group chats are created on first open by open_event_chat / open_group_chat.
-- The older notes feature (public.messages) is unchanged.

-- 1. Tables ------------------------------------------------------------------

create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'event', 'group')),
  event_id uuid unique references public.events (id) on delete cascade,
  community_id uuid unique references public.communities (id) on delete cascade,
  -- For direct chats: the two user ids, sorted and joined, so a pair has one chat.
  direct_key text unique,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  constraint chat_threads_ref_check check (
    (kind = 'direct' and direct_key is not null and event_id is null and community_id is null)
    or (kind = 'event' and event_id is not null and community_id is null and direct_key is null)
    or (kind = 'group' and community_id is not null and event_id is null and direct_key is null)
  )
);

create table if not exists public.chat_participants (
  thread_id uuid not null references public.chat_threads (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000 and length(btrim(body)) > 0),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_reads (
  thread_id uuid not null references public.chat_threads (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);

create index if not exists chat_messages_thread_idx on public.chat_messages (thread_id, created_at desc);
create index if not exists chat_participants_user_idx on public.chat_participants (user_id);

alter table public.chat_threads enable row level security;
alter table public.chat_participants enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_reads enable row level security;

-- 2. Access rules ------------------------------------------------------------

create or replace function public.is_chat_participant(p_thread uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.chat_participants p where p.thread_id = p_thread and p.user_id = auth.uid()
  );
$$;

create or replace function public.can_join_event_chat(p_event uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and (
    exists (select 1 from public.events e where e.id = p_event and e.host_id = auth.uid())
    or exists (
      select 1 from public.event_rsvps r
      where r.event_id = p_event and r.user_id = auth.uid() and r.status = 'going'
    )
  );
$$;

create or replace function public.can_read_chat(p_thread uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.chat_threads t
    where t.id = p_thread
      and (
        (
          t.kind = 'direct'
          and exists (select 1 from public.chat_participants p where p.thread_id = t.id and p.user_id = auth.uid())
          and not exists (
            select 1 from public.chat_participants o
            where o.thread_id = t.id and o.user_id <> auth.uid() and public.are_blocked(o.user_id, auth.uid())
          )
        )
        or (t.kind = 'event' and public.can_join_event_chat(t.event_id))
        or (
          t.kind = 'group'
          and exists (
            select 1 from public.community_members m
            where m.community_id = t.community_id and m.user_id = auth.uid()
          )
        )
      )
  );
$$;

-- Group owners and moderators look after their group chat; whoever can manage a session looks after its chat.
create or replace function public.can_moderate_chat_message(p_message uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and (
    exists (select 1 from public.profiles me where me.id = auth.uid() and me.is_steward)
    or exists (
      select 1 from public.chat_messages msg
      join public.chat_threads t on t.id = msg.thread_id
      where msg.id = p_message
        and (
          (
            t.kind = 'group' and exists (
              select 1 from public.community_members m
              where m.community_id = t.community_id and m.user_id = auth.uid() and m.role in ('owner', 'moderator')
            )
          )
          or (t.kind = 'event' and public.can_manage_event(t.event_id))
        )
    )
  );
$$;

-- 3. Keep the thread's last activity current ---------------------------------

create or replace function public.chat_touch_thread()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.chat_threads set last_message_at = new.created_at where id = new.thread_id;
  insert into public.chat_reads (thread_id, user_id, last_read_at)
  values (new.thread_id, new.sender_id, new.created_at)
  on conflict (thread_id, user_id) do update set last_read_at = greatest(public.chat_reads.last_read_at, excluded.last_read_at);
  return new;
end;
$$;

drop trigger if exists chat_messages_touch on public.chat_messages;
create trigger chat_messages_touch
  after insert on public.chat_messages
  for each row execute function public.chat_touch_thread();

-- 4. Opening session and group chats -----------------------------------------

create or replace function public.open_event_chat(p_event uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to open chats.';
  end if;
  if not exists (select 1 from public.events where id = p_event) then
    raise exception 'That session is gone.';
  end if;
  if not public.can_join_event_chat(p_event) then
    raise exception 'Session chat is for the host and players who are going.';
  end if;
  insert into public.chat_threads (kind, event_id) values ('event', p_event)
  on conflict (event_id) do nothing;
  select id into v_id from public.chat_threads where event_id = p_event;
  return v_id;
end;
$$;

create or replace function public.open_group_chat(p_community uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to open chats.';
  end if;
  if not exists (select 1 from public.communities where id = p_community) then
    raise exception 'That community is gone.';
  end if;
  if not exists (
    select 1 from public.community_members where community_id = p_community and user_id = auth.uid()
  ) then
    raise exception 'Join the group to read and post in its chat.';
  end if;
  insert into public.chat_threads (kind, community_id) values ('group', p_community)
  on conflict (community_id) do nothing;
  select id into v_id from public.chat_threads where community_id = p_community;
  return v_id;
end;
$$;

create or replace function public.mark_chat_read(p_thread uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_read_chat(p_thread) then
    return;
  end if;
  insert into public.chat_reads (thread_id, user_id, last_read_at)
  values (p_thread, auth.uid(), now())
  on conflict (thread_id, user_id) do update set last_read_at = greatest(public.chat_reads.last_read_at, excluded.last_read_at);
end;
$$;

-- 5. The chat list ------------------------------------------------------------
-- With p_thread null: every chat I can see (direct chats without a block, session chats for
-- sessions I host or am going to that start no earlier than a day ago, and my groups' chats,
-- including ones nobody has opened yet, where thread_id is null), newest activity first.
-- With p_thread set: that one chat. A direct chat with a block comes back with blocked true
-- and no message details, so the app can show a calm banner.

create or replace function public.my_chats(p_thread uuid default null)
returns table (
  thread_id uuid,
  kind text,
  ref_id uuid,
  title text,
  sport text,
  other_id uuid,
  other_name text,
  other_username text,
  other_avatar_color text,
  other_avatar_url text,
  other_city text,
  last_body text,
  last_sender_id uuid,
  last_sender_name text,
  last_at timestamptz,
  activity_at timestamptz,
  unread integer,
  member_count integer,
  blocked boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select auth.uid() as id
  ),
  candidates as (
    -- Direct chats I am in.
    select t.id as thread_id, 'direct'::text as kind, null::uuid as ref_id,
           o.display_name as title, null::text as sport, o.id as other_id,
           t.created_at as base_at, 2 as member_count,
           public.are_blocked(o.id, (select id from me)) as blocked
    from public.chat_threads t
    join public.chat_participants p on p.thread_id = t.id and p.user_id = (select id from me)
    join public.chat_participants op on op.thread_id = t.id and op.user_id <> p.user_id
    join public.profiles o on o.id = op.user_id
    where t.kind = 'direct'
    union all
    -- Sessions I host or am going to.
    select t.id, 'event', e.id, e.title, e.sport, null::uuid,
           coalesce(t.created_at, e.created_at),
           (select count(*)::integer from (
              select e.host_id as uid
              union
              select r.user_id from public.event_rsvps r where r.event_id = e.id and r.status = 'going'
           ) people),
           false
    from public.events e
    left join public.chat_threads t on t.event_id = e.id
    where (
        e.host_id = (select id from me)
        or exists (select 1 from public.event_rsvps r where r.event_id = e.id and r.user_id = (select id from me) and r.status = 'going')
      )
      and (p_thread is not null or e.starts_at >= now() - interval '1 day')
    union all
    -- My groups.
    select t.id, 'group', c.id, c.name, c.sport, null::uuid,
           coalesce(t.created_at, c.created_at),
           (select count(*)::integer from public.community_members cm where cm.community_id = c.id),
           false
    from public.community_members m
    join public.communities c on c.id = m.community_id
    left join public.chat_threads t on t.community_id = c.id
    where m.user_id = (select id from me)
  )
  select c.thread_id, c.kind, c.ref_id, c.title, c.sport, c.other_id,
         o.display_name, o.username, o.avatar_color, o.avatar_url, o.city,
         case when c.blocked then null else lm.body end,
         case when c.blocked then null else lm.sender_id end,
         case when c.blocked then null else lm.sender_name end,
         case when c.blocked then null else lm.created_at end,
         case when c.blocked then c.base_at else coalesce(lm.created_at, c.base_at) end,
         case when c.blocked or c.thread_id is null then 0 else (
           select count(*)::integer from public.chat_messages um
           where um.thread_id = c.thread_id
             and um.sender_id <> (select id from me)
             and not um.hidden
             and not public.are_blocked(um.sender_id, (select id from me))
             and um.created_at > coalesce(
               (select r.last_read_at from public.chat_reads r where r.thread_id = c.thread_id and r.user_id = (select id from me)),
               '-infinity'::timestamptz
             )
         ) end,
         c.member_count,
         c.blocked
  from candidates c
  left join public.profiles o on o.id = c.other_id
  left join lateral (
    select msg.body, msg.sender_id, sp.display_name as sender_name, msg.created_at
    from public.chat_messages msg
    join public.profiles sp on sp.id = msg.sender_id
    where msg.thread_id = c.thread_id
      and not msg.hidden
      and not public.are_blocked(msg.sender_id, (select id from me))
    order by msg.created_at desc
    limit 1
  ) lm on true
  where (select id from me) is not null
    and (
      (p_thread is null and not c.blocked)
      or (p_thread is not null and c.thread_id = p_thread)
    )
  order by 16 desc, c.title;
$$;

-- 6. Grants -------------------------------------------------------------------

revoke all on public.chat_threads from anon, authenticated;
revoke all on public.chat_participants from anon, authenticated;
revoke all on public.chat_messages from anon, authenticated;
revoke all on public.chat_reads from anon, authenticated;

grant select on public.chat_threads to authenticated;
grant select on public.chat_participants to authenticated;
grant select on public.chat_messages to authenticated;
-- Only these columns: hidden and created_at stay under the server's control.
grant insert (thread_id, sender_id, body) on public.chat_messages to authenticated;
grant select on public.chat_reads to authenticated;

revoke all on function public.is_chat_participant(uuid) from public, anon;
revoke all on function public.can_join_event_chat(uuid) from public, anon;
revoke all on function public.can_read_chat(uuid) from public, anon;
revoke all on function public.can_moderate_chat_message(uuid) from public, anon;
revoke all on function public.chat_touch_thread() from public, anon, authenticated;
revoke all on function public.open_event_chat(uuid) from public, anon;
revoke all on function public.open_group_chat(uuid) from public, anon;
revoke all on function public.mark_chat_read(uuid) from public, anon;
revoke all on function public.my_chats(uuid) from public, anon;

grant execute on function public.is_chat_participant(uuid) to authenticated;
grant execute on function public.can_join_event_chat(uuid) to authenticated;
grant execute on function public.can_read_chat(uuid) to authenticated;
grant execute on function public.can_moderate_chat_message(uuid) to authenticated;
grant execute on function public.open_event_chat(uuid) to authenticated;
grant execute on function public.open_group_chat(uuid) to authenticated;
grant execute on function public.mark_chat_read(uuid) to authenticated;
grant execute on function public.my_chats(uuid) to authenticated;

-- 7. Policies -----------------------------------------------------------------

drop policy if exists chat_threads_select on public.chat_threads;
create policy chat_threads_select on public.chat_threads
for select to authenticated
using (public.can_read_chat(id) or public.is_chat_participant(id));

drop policy if exists chat_participants_select on public.chat_participants;
create policy chat_participants_select on public.chat_participants
for select to authenticated
using (user_id = auth.uid() or public.is_chat_participant(thread_id));

drop policy if exists chat_messages_select on public.chat_messages;
create policy chat_messages_select on public.chat_messages
for select to authenticated
using (
  not hidden
  and public.can_read_chat(thread_id)
  and not public.are_blocked(sender_id, auth.uid())
);

drop policy if exists chat_messages_insert on public.chat_messages;
create policy chat_messages_insert on public.chat_messages
for insert to authenticated
with check (
  sender_id = auth.uid()
  and not hidden
  and public.can_read_chat(thread_id)
);

drop policy if exists chat_reads_select on public.chat_reads;
create policy chat_reads_select on public.chat_reads
for select to authenticated
using (user_id = auth.uid());

-- 8. Reports on messages ------------------------------------------------------

alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports
  add constraint reports_target_type_check
  check (target_type in ('post', 'comment', 'event', 'profile', 'community', 'message'));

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
    )
    or (r.target_type = 'message' and public.can_moderate_chat_message(r.target_id));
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
  elsif v_report.target_type = 'message' then
    v_allowed := public.can_moderate_chat_message(v_report.target_id);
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
  if p_action = 'hide' and v_report.target_type = 'message' then
    update public.chat_messages set hidden = true where id = v_report.target_id;
  end if;
  insert into public.moderation_actions (actor_id, target_type, target_id, action, reason)
  values (auth.uid(), v_report.target_type, v_report.target_id, p_action, v_report.reason);
end;
$$;

grant execute on function public.list_reports() to authenticated;
grant execute on function public.resolve_report(uuid, text) to authenticated;
