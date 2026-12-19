-- Optional framing for a post photo. Existing rows stay null and keep the old cover crop.
-- Apply after 0019. (First written as 0016 in pull request #20.)

alter table public.post_media
  add column if not exists crop_aspect double precision,
  add column if not exists crop_zoom double precision,
  add column if not exists crop_offset_x double precision,
  add column if not exists crop_offset_y double precision;

alter table public.post_media drop constraint if exists post_media_crop_aspect_check;
alter table public.post_media
  add constraint post_media_crop_aspect_check
  check (crop_aspect is null or (crop_aspect >= 0.4 and crop_aspect <= 3));

alter table public.post_media drop constraint if exists post_media_crop_zoom_check;
alter table public.post_media
  add constraint post_media_crop_zoom_check
  check (crop_zoom is null or (crop_zoom >= 1 and crop_zoom <= 4));

alter table public.post_media drop constraint if exists post_media_crop_offset_x_check;
alter table public.post_media
  add constraint post_media_crop_offset_x_check
  check (crop_offset_x is null or (crop_offset_x >= -1 and crop_offset_x <= 1));

alter table public.post_media drop constraint if exists post_media_crop_offset_y_check;
alter table public.post_media
  add constraint post_media_crop_offset_y_check
  check (crop_offset_y is null or (crop_offset_y >= -1 and crop_offset_y <= 1));
