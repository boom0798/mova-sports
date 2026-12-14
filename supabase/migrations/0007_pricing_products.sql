-- Pricing type on sessions and venues, and shop fields the admin fills in.

alter table public.events
  add column if not exists pricing_type text not null default 'free';
alter table public.events drop constraint if exists events_pricing_type_check;
alter table public.events
  add constraint events_pricing_type_check
  check (pricing_type in ('free', 'per_hour', 'per_person', 'entrance'));

alter table public.venues
  add column if not exists pricing_type text not null default 'per_hour';
alter table public.venues drop constraint if exists venues_pricing_type_check;
alter table public.venues
  add constraint venues_pricing_type_check
  check (pricing_type in ('free', 'per_hour', 'per_person', 'entrance'));

alter table public.products
  add column if not exists product_type text,
  add column if not exists sizes text[] not null default '{}',
  add column if not exists stock integer not null default 0;

alter table public.payments
  add column if not exists quantity integer not null default 1;
