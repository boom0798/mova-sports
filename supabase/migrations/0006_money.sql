-- Payments, venues, tickets, MOVA Plus, and the shop.
-- Row Level Security is enabled on every new table.
-- Provider secret keys are never stored here.

alter table public.event_rsvps
  add column if not exists priority boolean not null default false;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('pending', 'paid', 'refunded')),
  kind text not null check (kind in ('session', 'venue', 'ticket', 'plus', 'merch')),
  ref_id text not null,
  subtotal integer not null,
  fee integer not null,
  total integer not null,
  channel text,
  simulated boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.payment_events (
  provider_event_id text primary key,
  payment_id uuid not null references public.payments (id) on delete cascade,
  status text not null,
  created_at timestamptz not null default now()
);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  payee_id uuid not null references public.profiles (id) on delete cascade,
  payment_id uuid references public.payments (id) on delete set null,
  amount_php integer not null,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  created_at timestamptz not null default now()
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null check (city in ('davao', 'tagum')),
  sports text[] not null default '{}',
  hours text not null,
  price_per_hour integer not null,
  cover_url text,
  featured boolean not null default false,
  blurb text not null,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.venue_bookings (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  hours integer not null check (hours > 0),
  starts_at timestamptz not null,
  payment_id uuid references public.payments (id),
  status text not null check (status in ('confirmed', 'cancelled')),
  created_at timestamptz not null default now()
);

create table public.races (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  city text not null check (city in ('davao', 'tagum')),
  kind text not null check (kind in ('run', 'tournament')),
  when_label text not null,
  cover_url text,
  blurb text not null,
  is_demo boolean not null default true
);

create table public.ticket_tiers (
  id uuid primary key default gen_random_uuid(),
  race_id uuid not null references public.races (id) on delete cascade,
  name text not null,
  price_php integer not null,
  capacity integer not null check (capacity > 0),
  sold integer not null default 0,
  inclusions text not null default ''
);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  tier_id uuid not null references public.ticket_tiers (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  shirt_size text,
  token text not null unique,
  checked_in boolean not null default false,
  payment_id uuid references public.payments (id)
);

create table public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null check (status in ('active', 'cancelled')),
  until timestamptz not null,
  payment_id uuid references public.payments (id)
);

create table public.products (
  slug text primary key,
  name text not null,
  category text not null,
  price_php integer not null,
  image_url text,
  is_mockup boolean not null default true
);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  slug text not null,
  size text not null,
  qty integer not null check (qty > 0)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('Paid', 'Packed', 'Shipped', 'Pickup')),
  total integer not null,
  payment_id uuid references public.payments (id),
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  slug text not null,
  name text not null,
  size text not null,
  qty integer not null,
  price_php integer not null
);

alter table public.payments enable row level security;
alter table public.payment_events enable row level security;
alter table public.payouts enable row level security;
alter table public.venues enable row level security;
alter table public.venue_bookings enable row level security;
alter table public.races enable row level security;
alter table public.ticket_tiers enable row level security;
alter table public.tickets enable row level security;
alter table public.subscriptions enable row level security;
alter table public.products enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

grant select on public.payments to authenticated;
grant select on public.payouts to authenticated;
grant select on public.venues to anon, authenticated;
grant select on public.venue_bookings to authenticated;
grant select on public.races to anon, authenticated;
grant select on public.ticket_tiers to anon, authenticated;
grant select on public.tickets to authenticated;
grant select on public.subscriptions to authenticated;
grant select on public.products to anon, authenticated;
grant select, insert, delete on public.cart_items to authenticated;
grant select on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant update (cover_url) on public.venues to authenticated;
grant update (image_url) on public.products to authenticated;

create policy payments_own on public.payments for select to authenticated using (user_id = auth.uid());
create policy payouts_own on public.payouts for select to authenticated using (payee_id = auth.uid());
create policy venues_read on public.venues for select using (true);
create policy venues_cover on public.venues for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_steward));
create policy bookings_own on public.venue_bookings for select to authenticated using (user_id = auth.uid());
create policy races_read on public.races for select using (true);
create policy tiers_read on public.ticket_tiers for select using (true);
create policy tickets_own on public.tickets for select to authenticated using (user_id = auth.uid());
create policy subs_own on public.subscriptions for select to authenticated using (user_id = auth.uid());
create policy products_read on public.products for select using (true);
create policy cart_own on public.cart_items for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy orders_own on public.orders for select to authenticated using (user_id = auth.uid());
create policy items_own on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- Plus members are promoted before earlier free waitlist rows.
create or replace function public.cancel_rsvp(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.event_rsvps;
  v_next public.event_rsvps;
  v_title text;
begin
  if v_uid is null then
    raise exception 'Sign in to do that.';
  end if;
  perform 1 from public.events where id = p_event_id for update;
  select title into v_title from public.events where id = p_event_id;
  select * into v_row from public.event_rsvps
  where event_id = p_event_id and user_id = v_uid and status in ('going', 'waitlist');
  if not found then
    raise exception 'You do not have an active RSVP.';
  end if;
  update public.event_rsvps
  set status = 'cancelled', waitlist_position = null, attendance_token = null, priority = false, updated_at = now()
  where event_id = p_event_id and user_id = v_uid;
  update public.payments
  set status = 'refunded'
  where user_id = v_uid and kind = 'session' and ref_id = p_event_id::text and status = 'paid';
  if v_row.status = 'going' then
    select * into v_next
    from public.event_rsvps
    where event_id = p_event_id and status = 'waitlist'
    order by priority desc, waitlist_position asc
    limit 1
    for update;
    if found then
      update public.event_rsvps
      set status = 'going', waitlist_position = null, priority = false,
          attendance_token = 'mova1.' || p_event_id::text || '.' || v_next.user_id::text || '.' || encode(gen_random_bytes(9), 'hex'),
          updated_at = now()
      where event_id = p_event_id and user_id = v_next.user_id;
      perform public.notify_user(
        v_next.user_id, 'promoted', 'A spot opened',
        'You are going to ' || coalesce(v_title, 'the session') || '.',
        'promoted:' || p_event_id::text || ':' || v_next.user_id::text
      );
    end if;
  end if;
  return jsonb_build_object('status', 'cancelled', 'promoted', v_next.user_id);
end;
$$;
