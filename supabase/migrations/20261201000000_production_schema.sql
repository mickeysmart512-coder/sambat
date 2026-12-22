-- ============================================================================
-- DJ SAMBAT — PRODUCTION SUPABASE SCHEMA, RPCs, STORAGE & RLS POLICIES
-- Paste this entire script into the Supabase SQL Editor and run once.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Bookings Table
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text unique,
  full_name text not null,
  email text not null,
  phone text,
  event_date text not null,
  event_time text,
  event_type text not null,
  state text,
  location text not null,
  venue text,
  message text,
  total_price numeric(12,2) not null default 0,
  is_negotiated boolean not null default false,
  agreed_price numeric(12,2),
  negotiation_code text,
  status text not null default 'PENDING' check (status in ('PENDING', 'CONFIRMED', 'REJECTED', 'COMPLETED')),
  user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bookings add column if not exists reference text unique;
alter table public.bookings add column if not exists negotiation_code text;
alter table public.bookings add column if not exists user_id uuid;

create index if not exists bookings_email_idx on public.bookings (lower(email));
create index if not exists bookings_created_idx on public.bookings (created_at desc);

-- 2. Tours Table
create table if not exists public.tours (
  id uuid primary key default gen_random_uuid(),
  date text not null,
  date_time timestamptz,
  city text not null,
  venue text not null,
  status text not null default 'TICKETS' check (status in ('TICKETS', 'LIVE', 'SOLD OUT')),
  ticketing_enabled boolean not null default true,
  ticket_mode text not null default 'PLATFORM_DEFAULT' check (ticket_mode in ('PLATFORM_DEFAULT', 'EVENT_TICKET')),
  ticket_image_url text,
  currency text not null default 'NGN',
  sale_starts_at timestamptz,
  sale_ends_at timestamptz,
  per_order_limit integer not null default 6 check (per_order_limit >= 1),
  sold_out_message text default 'This show is currently sold out.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tours add column if not exists ticket_image_url text;

-- 3. Ticket Tiers Table
create table if not exists public.ticket_tiers (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tours(id) on delete cascade,
  name text not null,
  description text,
  perks text,
  image_url text,
  price numeric(12,2) not null default 0 check (price >= 0),
  quantity integer not null default 0 check (quantity >= 0),
  sold integer not null default 0 check (sold >= 0),
  per_order_limit integer,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ticket_tiers add column if not exists updated_at timestamptz not null default now();
create index if not exists ticket_tiers_tour_idx on public.ticket_tiers (tour_id, sort_order);

-- 4. Orders / Transactions Table
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  idempotency_key text unique not null,
  tour_id uuid not null references public.tours(id) on delete restrict,
  buyer_name text not null,
  email text not null,
  phone text not null,
  notes text,
  currency text not null default 'NGN',
  amount numeric(12,2) not null check (amount >= 0),
  status text not null default 'PENDING' check (status in ('PENDING', 'PAID', 'FULFILLED', 'FAILED', 'CANCELLED')),
  payment_provider text not null default 'paystack',
  payment_status text not null default 'PENDING',
  payment_ref text unique,
  inventory_released boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders add column if not exists payment_provider text not null default 'paystack';
alter table public.orders add column if not exists inventory_released boolean not null default false;
alter table public.orders add column if not exists metadata jsonb not null default '{}'::jsonb;
alter table public.orders add column if not exists paid_at timestamptz;
alter table public.orders add column if not exists updated_at timestamptz not null default now();

create index if not exists orders_email_idx on public.orders (lower(email));
create index if not exists orders_tour_idx on public.orders (tour_id, created_at desc);

-- 5. Order Items Table
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  ticket_tier_id uuid not null references public.ticket_tiers(id) on delete restrict,
  tier_name text not null,
  unit_price numeric(12,2) not null,
  quantity integer not null check (quantity >= 1),
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_idx on public.order_items (order_id);

-- 6. Issued Individual Tickets Table (QR + Check-in)
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  tour_id uuid not null references public.tours(id) on delete cascade,
  ticket_tier_id uuid references public.ticket_tiers(id) on delete set null,
  tier_name text not null,
  ticket_code text unique not null,
  qr_payload text not null,
  holder_name text not null,
  holder_email text not null,
  holder_phone text not null,
  status text not null default 'VALID' check (status in ('VALID', 'CHECKED_IN', 'CANCELLED')),
  checked_in_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists tickets_order_idx on public.tickets (order_id);
create index if not exists tickets_email_idx on public.tickets (lower(holder_email));
create index if not exists tickets_tour_idx on public.tickets (tour_id);

-- 7. VIP Waitlist Table
create table if not exists public.vip_waitlist (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text not null,
  source text not null default 'tour',
  created_at timestamptz not null default now()
);

-- 8. State Override Prices Table
create table if not exists public.state_prices (
  id uuid primary key default gen_random_uuid(),
  state_name text unique not null,
  price numeric(12,2) not null check (price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. Negotiation Codes Table
create table if not exists public.negotiation_codes (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  price numeric(12,2) not null check (price >= 0),
  expires_at timestamptz not null,
  is_used boolean not null default false,
  created_at timestamptz not null default now()
);

-- 10. Settings Table
create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  value text not null,
  updated_at timestamptz not null default now()
);

-- 11. Media Assets Table (Unified dynamic media across Hero, Highlights, Gallery, About, Music Mixes, Hype Drops)
create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  page text not null,
  section text not null,
  title text not null,
  subtitle text,
  caption text,
  media_url text,
  storage_path text,
  poster_url text,
  media_type text not null default 'image' check (media_type in ('image', 'video', 'audio', 'youtube')),
  orientation text not null default 'landscape' check (orientation in ('landscape', 'portrait')),
  link_url text,
  alt_text text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists media_assets_lookup_idx
  on public.media_assets (page, section, is_active, sort_order);

-- 12. Site Content Table (Dynamic copy, contact info, social handles, package text)
create table if not exists public.site_content (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  value text not null,
  content_type text not null default 'text',
  updated_at timestamptz not null default now()
);

-- 13. Admin Login Rate Limiting Table
create table if not exists public.admin_login_attempts (
  ip_hash text primary key,
  failures integer not null default 0,
  window_started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- ATOMIC INVENTORY RESERVATION & RELEASE FUNCTIONS
-- Prevents race conditions / overselling and duplicate stock release.
-- ============================================================================

create or replace function public.reserve_ticket_tiers(p_items jsonb)
returns void
language plpgsql
security definer
as $$
declare
  item jsonb;
  v_tier_id uuid;
  v_qty integer;
  v_updated integer;
begin
  for item in select * from jsonb_array_elements(p_items)
  loop
    v_tier_id := (item->>'tierId')::uuid;
    v_qty := (item->>'quantity')::integer;

    if v_qty is null or v_qty < 1 then
      raise exception 'Invalid ticket quantity';
    end if;

    update public.ticket_tiers
      set sold = sold + v_qty,
          updated_at = now()
      where id = v_tier_id
        and (quantity - sold) >= v_qty;

    get diagnostics v_updated = row_count;
    if v_updated = 0 then
      raise exception 'Not enough tickets remaining for selected tier';
    end if;
  end loop;
end;
$$;

create or replace function public.release_order_inventory(p_order_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  v_released boolean;
  rec record;
begin
  select inventory_released into v_released
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_released then
    return;
  end if;

  for rec in select ticket_tier_id, quantity from public.order_items where order_id = p_order_id
  loop
    update public.ticket_tiers
      set sold = greatest(0, sold - rec.quantity),
          updated_at = now()
      where id = rec.ticket_tier_id;
  end loop;

  update public.orders
    set inventory_released = true,
        status = case when status = 'PENDING' then 'FAILED' else status end,
        payment_status = case when payment_status = 'PENDING' then 'FAILED' else payment_status end,
        updated_at = now()
    where id = p_order_id;
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Public reads allowed only on storefront catalog/content tables.
-- Protected operational data (orders, tickets, negotiation codes, waitlist, admin)
-- is accessed strictly via server-side routes using SUPABASE_SERVICE_ROLE_KEY.
-- ============================================================================

alter table public.bookings enable row level security;
alter table public.tours enable row level security;
alter table public.ticket_tiers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.tickets enable row level security;
alter table public.vip_waitlist enable row level security;
alter table public.state_prices enable row level security;
alter table public.negotiation_codes enable row level security;
alter table public.settings enable row level security;
alter table public.media_assets enable row level security;
alter table public.site_content enable row level security;
alter table public.admin_login_attempts enable row level security;

-- Drop legacy permissive policies if upgrading from earlier migration
drop policy if exists "public bookings access" on public.bookings;
drop policy if exists "public tours access" on public.tours;
drop policy if exists "public ticket tiers access" on public.ticket_tiers;
drop policy if exists "public orders access" on public.orders;
drop policy if exists "public order items access" on public.order_items;
drop policy if exists "public waitlist access" on public.vip_waitlist;
drop policy if exists "public state prices access" on public.state_prices;
drop policy if exists "public negotiation access" on public.negotiation_codes;
drop policy if exists "public settings access" on public.settings;
drop policy if exists "public catalog access" on public.catalog;
drop policy if exists "public appearance access" on public.appearance_items;

-- Public Read Policies (Storefront)
drop policy if exists "public read tours" on public.tours;
create policy "public read tours" on public.tours for select to anon, authenticated using (true);

drop policy if exists "public read ticket_tiers" on public.ticket_tiers;
create policy "public read ticket_tiers" on public.ticket_tiers for select to anon, authenticated using (true);

drop policy if exists "public read state_prices" on public.state_prices;
create policy "public read state_prices" on public.state_prices for select to anon, authenticated using (true);

drop policy if exists "public read settings" on public.settings;
create policy "public read settings" on public.settings for select to anon, authenticated using (true);

drop policy if exists "public read media_assets" on public.media_assets;
create policy "public read media_assets" on public.media_assets for select to anon, authenticated using (is_active = true);

drop policy if exists "public read site_content" on public.site_content;
create policy "public read site_content" on public.site_content for select to anon, authenticated using (true);

-- Authenticated User Own Data Reads (for /dashboard client session)
drop policy if exists "users read own bookings" on public.bookings;
create policy "users read own bookings" on public.bookings
  for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists "users read own tickets" on public.tickets;
create policy "users read own tickets" on public.tickets
  for select to authenticated
  using (lower(holder_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- ============================================================================
-- SUPABASE STORAGE BUCKET & POLICIES
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sambat-media',
  'sambat-media',
  true,
  52428800,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm',
    'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public sambat media read" on storage.objects;
create policy "public sambat media read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'sambat-media');

-- Storage writes/deletes happen exclusively via authenticated server-side Admin API routes
-- using SUPABASE_SERVICE_ROLE_KEY, so no anon write policy is granted.

-- ============================================================================
-- INITIAL PRODUCTION DEFAULTS (Idempotent Seed)
-- ============================================================================

insert into public.settings (key, value) values
  ('price_wedding', '150000'),
  ('price_club', '100000'),
  ('price_birthday', '50000'),
  ('price_corporate', '200000'),
  ('travel_fee', '30000'),
  ('default_ticket_regular_price', '10000'),
  ('default_ticket_vip_price', '25000'),
  ('base_location', 'Lagos')
on conflict (key) do nothing;

insert into public.site_content (key, value, content_type) values
  ('hero_eyebrow', 'LAGOS · NIGERIA · AVAILABLE NATIONWIDE', 'text'),
  ('hero_title', 'DJ SAMBAT', 'text'),
  ('hero_subtitle', 'LIVE MC & DJ', 'text'),
  ('hero_copy', 'Live MC, crowd-control hypeman & set curator — commanding the mic alongside your resident DJ or delivering full DJ + sound sets for weddings, clubs and corporate stages.', 'text'),
  ('hero_marquee', 'WEDDING RECEPTIONS · CLUB PEAK HOURS · PRIVATE CELEBRATIONS · CORPORATE STAGES · ', 'text'),
  ('about_heading', 'THE VOICE OF THE NIGHT', 'text'),
  ('about_bio_1', 'Live MC, crowd-control hypeman and set curator for weddings, clubs and corporate stages. He hosts entrances and reception moments, guides peak-hour transitions alongside a resident DJ, or delivers a full DJ and sound set when the event needs it.', 'text'),
  ('about_bio_2', 'Before the event, Sambat aligns the cue sheet and music handoffs with the planner and resident DJ. On the night, he keeps announcements clear and moves the room between key moments without interrupting the programme.', 'text'),
  ('past_venues', 'The Good Beach · Eko Hotel · Quilox · Landmark · The Terrace', 'text'),
  ('whatsapp_number', '2347018294200', 'text'),
  ('phone_display', '+234 701 829 4200', 'text'),
  ('booking_email', 'bookings@djsambat.com', 'text'),
  ('instagram_url', 'https://www.instagram.com/dj.sambat?gwpx=MWhnNWRneWZzdDhpOA==', 'text'),
  ('tiktok_url', 'https://www.tiktok.com/@djsambat?_r=1&_d=f1ceaha8a096c8&sec_uid=MS4wLjABAAAAp02pg2i1uPvudgowl_SDtWPC-94mgZzNV3wqcC0-UxtrwDbSWWUN5YiFoUNaB25V&share_author_id=6872893238632023041&sharer_language=en&source=h5_m&u_code=ebh2k1feh02h1f&timestamp=1796311446&user_id=7313886709388280838&sec_user_id=MS4wLjABAAAAKJGM9kM9cCxGIY5rVrRgi8tY9GQ3MgrOuoMv-SuBSQ3P-sqw6i8YiD2e1Fv7_O0A&item_author_type=2&utm_source=copy&utm_campaign=client_share&utm_medium=android&share_iid=7685323864415602450&share_link_id=65ac9bf6-1274-43b2-8e5f-a6475ed7d38f&share_app_id=1233&ugbiz_name=ACCOUNT&ug_btm=b6880%2Cb5836&social_share_type=5&share_enter_from=others_homepage&item_author_type=2&enable_checksum=1', 'text'),
  ('youtube_url', 'https://www.youtube.com/@djsambat', 'text')
on conflict (key) do nothing;

insert into public.media_assets (page, section, title, subtitle, media_url, media_type, orientation, alt_text, is_active, sort_order)
select 'home', 'hero', 'DJ SAMBAT', 'LIVE MC & DJ', '/images/sambat-stage-hero.jpg', 'image', 'landscape', 'DJ Sambat live on stage', true, 0
where not exists (select 1 from public.media_assets where page = 'home' and section = 'hero');

insert into public.media_assets (page, section, title, subtitle, media_url, media_type, orientation, alt_text, is_active, sort_order)
select 'about', 'portrait', 'On Stage in Lagos', 'Live Performance', '/images/sambat-stage-hero.jpg', 'image', 'portrait', 'DJ Sambat performing live', true, 0
where not exists (select 1 from public.media_assets where page = 'about' and section = 'portrait');

insert into public.media_assets (page, section, title, subtitle, media_url, media_type, orientation, alt_text, is_active, sort_order)
select 'home', 'gallery', 'Peak-Hour Crowd Control', 'Club & Festival Energy', '/gallery-1.png', 'image', 'landscape', 'DJ Sambat commanding the crowd', true, 1
where not exists (select 1 from public.media_assets where page = 'home' and section = 'gallery');

insert into public.media_assets (page, section, title, subtitle, media_url, media_type, orientation, alt_text, is_active, sort_order)
select 'home', 'gallery', 'Luxury Reception Hosting', 'Weddings & Galas', '/gallery-2.png', 'image', 'landscape', 'DJ Sambat hosting a reception', true, 2
where not exists (select 1 from public.media_assets where page = 'home' and section = 'gallery' and sort_order = 2);
