-- Groups for an activity: where they usually meet, when, and who they suit.

alter table public.communities
  add column if not exists home_base text,
  add column if not exists schedule text,
  add column if not exists level text not null default 'all';

alter table public.communities drop constraint if exists communities_level_check;
alter table public.communities
  add constraint communities_level_check check (level in ('all', 'beginner', 'intermediate', 'competitive'));

alter table public.communities drop constraint if exists communities_details_check;
alter table public.communities
  add constraint communities_details_check
  check ((home_base is null or length(home_base) <= 120) and (schedule is null or length(schedule) <= 80));

-- A group is a club (anyone into the sport), a team (a fixed roster) or an organization
-- (a company, school or association). Teams and organizations usually ask people to request to join.

alter table public.communities
  add column if not exists kind text not null default 'club',
  add column if not exists join_policy text not null default 'open';

alter table public.communities drop constraint if exists communities_kind_check;
alter table public.communities
  add constraint communities_kind_check check (kind in ('club', 'team', 'organization'));
alter table public.communities drop constraint if exists communities_join_policy_check;
alter table public.communities
  add constraint communities_join_policy_check check (join_policy in ('open', 'request'));

create or replace function public.manages_community(p_community uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.community_members m
    where m.community_id = p_community and m.user_id = auth.uid() and m.role in ('owner', 'moderator')
  ) or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward);
$$;
revoke all on function public.manages_community(uuid) from public;
grant execute on function public.manages_community(uuid) to authenticated;

create table if not exists public.community_requests (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

alter table public.community_requests enable row level security;
grant select, insert, delete on public.community_requests to authenticated;

drop policy if exists community_requests_select on public.community_requests;
create policy community_requests_select on public.community_requests
for select to authenticated
using (user_id = auth.uid() or public.manages_community(community_id));

drop policy if exists community_requests_insert on public.community_requests;
create policy community_requests_insert on public.community_requests
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (select 1 from public.communities c where c.id = community_id and c.join_policy = 'request')
  and not exists (select 1 from public.community_members m where m.community_id = community_requests.community_id and m.user_id = auth.uid())
);

drop policy if exists community_requests_delete on public.community_requests;
create policy community_requests_delete on public.community_requests
for delete to authenticated
using (user_id = auth.uid() or public.manages_community(community_id));

-- Joining directly works only for open groups. The owner still adds themselves when creating a group.
drop policy if exists members_insert on public.community_members;
create policy members_insert on public.community_members
for insert to authenticated
with check (
  user_id = auth.uid()
  and (
    (role = 'member' and exists (select 1 from public.communities c where c.id = community_id and c.join_policy = 'open'))
    or (role = 'owner' and exists (select 1 from public.communities c where c.id = community_id and c.created_by = auth.uid()))
  )
);

-- An owner or moderator approves a request: the person becomes a member and the request is cleared.
create or replace function public.answer_join_request(p_community uuid, p_user uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if not public.manages_community(p_community) then
    raise exception 'Only an owner or moderator can answer requests.';
  end if;
  if not exists (select 1 from public.community_requests where community_id = p_community and user_id = p_user) then
    raise exception 'That request is no longer open.';
  end if;
  delete from public.community_requests where community_id = p_community and user_id = p_user;
  if p_approve then
    insert into public.community_members (community_id, user_id, role) values (p_community, p_user, 'member')
    on conflict do nothing;
    select name into v_name from public.communities where id = p_community;
    perform public.notify_user(p_user, 'community', 'You are in ' || coalesce(v_name, 'the group'), 'Your request to join was accepted.', 'join:' || p_community::text || ':' || p_user::text);
  end if;
end;
$$;
revoke all on function public.answer_join_request(uuid, uuid, boolean) from public;
grant execute on function public.answer_join_request(uuid, uuid, boolean) to authenticated;
