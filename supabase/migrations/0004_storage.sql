-- Supabase Storage. Skip this file on a plain Postgres without the storage schema.

insert into storage.buckets (id, name, public)
values ('post-media', 'post-media', true)
on conflict (id) do nothing;

create policy post_media_public_read on storage.objects
for select using (bucket_id = 'post-media');

create policy post_media_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'post-media'
  and auth.uid()::text = (storage.foldername(name))[1]
);

create policy post_media_update_own on storage.objects
for update to authenticated
using (
  bucket_id = 'post-media'
  and auth.uid()::text = (storage.foldername(name))[1]
);
