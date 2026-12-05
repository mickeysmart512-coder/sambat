-- DJ Sambat public forms and admin dashboard tables
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text,
  event_date text,
  event_time text,
  event_type text,
  state text,
  location text,
  venue text,
  message text,
  total_price numeric(12,2) default 0,
  is_negotiated boolean default false,
  agreed_price numeric(12,2),
  status text default 'PENDING',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.tours (
  id uuid primary key default gen_random_uuid(),
  date text,
  date_time timestamptz,
  city text,
  venue text,
  status text default 'TICKETS',
  ticketing_enabled boolean default true,
  ticket_mode text default 'PLATFORM_DEFAULT',
  currency text default 'NGN',
  sale_starts_at timestamptz,
  sale_ends_at timestamptz,
  per_order_limit integer default 6,
  sold_out_message text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.ticket_tiers (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid references public.tours(id) on delete cascade,
  name text not null,
  description text,
  perks text,
  image_url text,
  price numeric(12,2) not null default 0,
  quantity integer not null default 0,
  sold integer not null default 0,
  per_order_limit integer,
  sort_order integer default 0,
  created_at timestamptz default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  idempotency_key text unique not null,
  tour_id uuid references public.tours(id),
  buyer_name text not null,
  email text not null,
  phone text,
  notes text,
  currency text default 'NGN',
  amount numeric(12,2) not null,
  status text default 'PENDING',
  payment_status text default 'PENDING',
  payment_ref text,
  created_at timestamptz default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete cascade,
  ticket_tier_id uuid,
  tier_name text,
  unit_price numeric(12,2),
  quantity integer default 1,
  created_at timestamptz default now()
);

create table if not exists public.vip_waitlist (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text not null,
  source text default 'tour',
  created_at timestamptz default now()
);

create table if not exists public.state_prices (
  id uuid primary key default gen_random_uuid(),
  state_name text unique not null,
  price numeric(12,2) not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.negotiation_codes (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  price numeric(12,2) not null,
  expires_at timestamptz not null,
  is_used boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  value text not null,
  updated_at timestamptz default now()
);

create table if not exists public.catalog (
  id uuid primary key default gen_random_uuid(),
  url text unique not null,
  platform text,
  is_visible boolean default true,
  sort_order integer default 0,
  created_at timestamptz default now()
);

-- Dynamic appearance management
create table if not exists public.appearance_items (
  id uuid primary key default gen_random_uuid(),
  page text not null,
  section text not null,
  title text not null,
  subtitle text,
  media_url text,
  poster_url text,
  media_type text not null default 'image',
  orientation text not null default 'landscape',
  link_url text,
  alt_text text,
  visible boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists appearance_items_lookup
  on public.appearance_items (page, section, visible, sort_order);

alter table public.bookings enable row level security;
alter table public.tours enable row level security;
alter table public.ticket_tiers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.vip_waitlist enable row level security;
alter table public.state_prices enable row level security;
alter table public.negotiation_codes enable row level security;
alter table public.settings enable row level security;
alter table public.catalog enable row level security;
alter table public.appearance_items enable row level security;

create policy "public bookings access" on public.bookings for all to anon, authenticated using (true) with check (true);
create policy "public tours access" on public.tours for all to anon, authenticated using (true) with check (true);
create policy "public ticket tiers access" on public.ticket_tiers for all to anon, authenticated using (true) with check (true);
create policy "public orders access" on public.orders for all to anon, authenticated using (true) with check (true);
create policy "public order items access" on public.order_items for all to anon, authenticated using (true) with check (true);
create policy "public waitlist access" on public.vip_waitlist for all to anon, authenticated using (true) with check (true);
create policy "public state prices access" on public.state_prices for all to anon, authenticated using (true) with check (true);
create policy "public negotiation access" on public.negotiation_codes for all to anon, authenticated using (true) with check (true);
create policy "public settings access" on public.settings for all to anon, authenticated using (true) with check (true);
create policy "public catalog access" on public.catalog for all to anon, authenticated using (true) with check (true);
create policy "public appearance access" on public.appearance_items
  for all to anon, authenticated using (true) with check (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'appearance-media',
  'appearance-media',
  true,
  52428800,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','audio/mpeg','audio/wav','audio/ogg']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public appearance media read" on storage.objects;
create policy "public appearance media read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'appearance-media');

drop policy if exists "public appearance media write" on storage.objects;
create policy "public appearance media write" on storage.objects
  for all to anon, authenticated using (bucket_id = 'appearance-media') with check (bucket_id = 'appearance-media');
