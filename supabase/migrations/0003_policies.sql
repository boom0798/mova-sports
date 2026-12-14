-- Grants and policies. push_deliveries and account_deletions stay closed to clients.

revoke all on public.push_deliveries from anon, authenticated;
revoke all on public.account_deletions from anon, authenticated;
revoke insert, update, delete on public.event_rsvps from anon, authenticated;
revoke insert, update, delete on public.attendance from anon, authenticated;
revoke insert, update, delete on public.notifications from anon, authenticated;
revoke insert, update, delete on public.moderation_actions from anon, authenticated;

grant select on public.profiles to anon, authenticated;
grant update (
  display_name, username, bio, city, sports, avatar_color,
  profile_visibility, show_city, allow_messages, push_opt_in, expo_push_token
) on public.profiles to authenticated;

grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;

grant select, insert, delete on public.blocks to authenticated;

grant select on public.communities to anon, authenticated;
grant insert on public.communities to authenticated;

grant select on public.community_members to anon, authenticated;
grant insert on public.community_members to authenticated;

grant select on public.posts to anon, authenticated;
grant insert on public.posts to authenticated;

grant select on public.post_media to anon, authenticated;
grant insert on public.post_media to authenticated;

grant select on public.comments to anon, authenticated;
grant insert on public.comments to authenticated;

grant select, insert, update, delete on public.reactions to authenticated;

grant select on public.events to anon, authenticated;
grant insert on public.events to authenticated;

grant select on public.event_rsvps to anon, authenticated;
grant select on public.attendance to authenticated;
grant select on public.event_counts to anon, authenticated;

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

grant select, insert on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;

grant insert on public.reports to authenticated;

grant execute on function public.rsvp_event(uuid) to authenticated;
grant execute on function public.cancel_rsvp(uuid) to authenticated;
grant execute on function public.check_in(uuid, text) to authenticated;
grant execute on function public.mark_attended(uuid, uuid) to authenticated;
grant execute on function public.attendance_board(text, text) to anon, authenticated;
grant execute on function public.event_roster(uuid) to anon, authenticated;
grant execute on function public.leave_community(uuid) to authenticated;
grant execute on function public.set_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.list_reports() to authenticated;
grant execute on function public.resolve_report(uuid, text) to authenticated;
grant execute on function public.can_moderate() to authenticated;
grant execute on function public.can_message(uuid) to authenticated;
grant execute on function public.are_blocked(uuid, uuid) to anon, authenticated;
grant execute on function public.can_manage_event(uuid) to authenticated;

revoke all on function public.delete_user_data(uuid) from public, anon, authenticated;
revoke all on function public.notify_user(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.delete_user_data(uuid) to service_role;

create policy profiles_select on public.profiles
for select using (
  deleted_at is null
  and (
    id = auth.uid()
    or (
      not public.are_blocked(id, auth.uid())
      and (
        profile_visibility = 'public'
        or (profile_visibility = 'members' and auth.uid() is not null)
      )
    )
  )
);

create policy profiles_update_own on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy follows_select on public.follows
for select using (true);

create policy follows_insert on public.follows
for insert to authenticated
with check (
  follower_id = auth.uid()
  and not public.are_blocked(follower_id, followee_id)
);

create policy follows_delete on public.follows
for delete to authenticated
using (follower_id = auth.uid());

create policy blocks_own on public.blocks
for all to authenticated
using (blocker_id = auth.uid())
with check (blocker_id = auth.uid());

create policy communities_select on public.communities
for select using (true);

create policy communities_insert on public.communities
for insert to authenticated
with check (created_by = auth.uid());

create policy members_select on public.community_members
for select using (true);

create policy members_insert on public.community_members
for insert to authenticated
with check (
  user_id = auth.uid()
  and (
    role = 'member'
    or (
      role = 'owner'
      and exists (
        select 1 from public.communities c
        where c.id = community_id and c.created_by = auth.uid()
      )
    )
  )
);

create policy posts_select on public.posts
for select using (
  (
    moderation_status = 'visible'
    and exists (select 1 from public.profiles p where p.id = author_id)
  )
  or author_id = auth.uid()
  or (
    moderation_status = 'hidden'
    and exists (
      select 1 from public.community_members m
      where m.community_id = posts.community_id
        and m.user_id = auth.uid()
        and m.role in ('owner', 'moderator')
    )
  )
);

create policy posts_insert on public.posts
for insert to authenticated
with check (author_id = auth.uid() and moderation_status = 'visible');

create policy media_select on public.post_media
for select using (
  exists (select 1 from public.posts p where p.id = post_id)
);

create policy media_insert on public.post_media
for insert to authenticated
with check (
  exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
);

create policy comments_select on public.comments
for select using (
  exists (select 1 from public.profiles p where p.id = author_id)
);

create policy comments_insert on public.comments
for insert to authenticated
with check (author_id = auth.uid());

create policy reactions_select on public.reactions
for select to authenticated
using (true);

create policy reactions_write on public.reactions
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy events_select on public.events
for select using (true);

create policy events_insert on public.events
for insert to authenticated
with check (host_id = auth.uid());

create policy rsvps_select on public.event_rsvps
for select using (
  status = 'going'
  or user_id = auth.uid()
  or public.can_manage_event(event_id)
);

create policy attendance_select on public.attendance
for select to authenticated
using (
  user_id = auth.uid()
  or public.can_manage_event(event_id)
);

create policy notifications_select on public.notifications
for select to authenticated
using (user_id = auth.uid());

create policy notifications_read on public.notifications
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy messages_select on public.messages
for select to authenticated
using (
  (sender_id = auth.uid() or recipient_id = auth.uid())
  and not public.are_blocked(sender_id, recipient_id)
);

create policy messages_insert on public.messages
for insert to authenticated
with check (
  sender_id = auth.uid()
  and public.can_message(recipient_id)
);

create policy messages_read on public.messages
for update to authenticated
using (recipient_id = auth.uid())
with check (recipient_id = auth.uid());

create policy reports_insert on public.reports
for insert to authenticated
with check (reporter_id = auth.uid() and status = 'open');
