-- Invite posts: spot limits, a downpayment to secure a spot, and the trail or route.
-- No payment provider is connected. Joining an invite that asks for a downpayment is refused here
-- until real payments exist, so nobody can hold a paid spot without paying.

alter table public.posts
  add column if not exists invite_destination text,
  add column if not exists spot_limit integer,
  add column if not exists downpayment_php integer;

alter table public.posts drop constraint if exists posts_spot_limit_check;
alter table public.posts
  add constraint posts_spot_limit_check check (spot_limit is null or (kind = 'invite' and spot_limit between 2 and 200));

alter table public.posts drop constraint if exists posts_downpayment_check;
alter table public.posts
  add constraint posts_downpayment_check
  check (downpayment_php is null or (kind = 'invite' and spot_limit is not null and downpayment_php between 20 and 5000));

alter table public.posts drop constraint if exists posts_destination_check;
alter table public.posts
  add constraint posts_destination_check check (invite_destination is null or kind = 'invite');

-- Counts joins without being limited by the caller's view of post_joins.
create or replace function public.invite_has_room(p_post uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.spot_limit is null or (select count(*) from public.post_joins j where j.post_id = p.id) < p.spot_limit
     from public.posts p where p.id = p_post),
    false
  );
$$;

revoke all on function public.invite_has_room(uuid) from public;
grant execute on function public.invite_has_room(uuid) to authenticated;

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
      and p.downpayment_php is null
      and not public.are_blocked(p.author_id, auth.uid())
  )
  and public.invite_has_room(post_id)
);
