-- Fix: set_member_role let a caller who is not a member of the community change roles.
-- For a non-member, v_actor is null, so `v_actor <> 'owner'` was null and the owner check
-- never raised. Treat a missing membership as "not an owner".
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
  if coalesce(v_actor, '') <> 'owner'
     and not exists (select 1 from public.profiles where id = auth.uid() and is_steward) then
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
