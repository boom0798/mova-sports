-- New profiles start in Tagum. Existing rows keep the city already stored.

alter table public.profiles alter column city set default 'tagum';
