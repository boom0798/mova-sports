-- Shop storefront, color variants, and per color/size stock.

alter table public.products
  add column if not exists colors jsonb not null default '[]'::jsonb,
  add column if not exists is_new boolean not null default false;

alter table public.cart_items
  add column if not exists color text not null default '';

alter table public.order_items
  add column if not exists color text not null default '';

create table if not exists public.shop_settings (
  id integer primary key default 1 check (id = 1),
  promo text not null,
  headline text not null,
  subline text not null,
  hero_url text
);

insert into public.shop_settings (id, promo, headline, subline, hero_url)
values (
  1,
  'Free shipping in Davao & Tagum over ₱1,500',
  'MOVE FURTHER TOGETHER',
  'Performance apparel and gear for every move, every sport, and every kind of adventure.',
  null
)
on conflict (id) do nothing;

create table if not exists public.shop_categories (
  id text primary key,
  name text not null,
  image_url text,
  sort integer not null
);

insert into public.shop_categories (id, name, sort) values
  ('running', 'Running', 0),
  ('training', 'Training', 1),
  ('outdoor', 'Outdoor', 2),
  ('racket', 'Racket Sports', 3),
  ('cycling', 'Cycling', 4),
  ('accessories', 'Accessories', 5)
on conflict (id) do nothing;

alter table public.shop_settings enable row level security;
alter table public.shop_categories enable row level security;

grant select on public.shop_settings to anon, authenticated;
grant select on public.shop_categories to anon, authenticated;
grant update on public.shop_settings to authenticated;
grant update on public.shop_categories to authenticated;
grant insert, update, delete on public.products to authenticated;

create policy shop_settings_read on public.shop_settings for select using (true);
create policy shop_categories_read on public.shop_categories for select using (true);
create policy shop_settings_admin on public.shop_settings for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward));
create policy shop_categories_admin on public.shop_categories for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward));
create policy products_admin_insert on public.products for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward));
create policy products_admin_update on public.products for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward));
create policy products_admin_delete on public.products for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward));
