-- ============================================================================
-- DJ SAMBAT — PRODUCTION BOOKING ENGINE SCHEMA
--
-- Idempotent migration: safe to re-run. Uses `create table if not exists`,
-- `create index if not exists`, `create or replace function`, and `on conflict`
-- idempotency for storage buckets.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Extensions
-- ----------------------------------------------------------------------------
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. bookings
-- ----------------------------------------------------------------------------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_ref text unique not null,
  client_name text not null,
  client_email text not null,
  client_phone text,
  event_type text not null,
  event_date text not null,
  event_time text not null,
  duration_hours numeric(4,2) not null default 1,
  venue_name text not null,
  venue_address text not null,
  venue_place_id text,
  venue_lat double precision,
  venue_lng double precision,
  is_manual_address boolean not null default false,
  standard_amount numeric(12,2) not null default 0,
  final_amount numeric(12,2) not null default 0,
  applied_unlock_code text,
  payment_status text not null default 'PENDING'
    check (payment_status in ('PENDING','CONFIRMED','FAILED','DISPUTED')),
  booking_status text not null default 'AWAITING_PAYMENT'
    check (booking_status in ('AWAITING_PAYMENT','CONFIRMED','COMPLETED','CANCELLED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_booking_ref_idx on public.bookings (booking_ref);
create index if not exists bookings_client_email_idx on public.bookings (client_email);
create index if not exists bookings_payment_status_idx on public.bookings (payment_status);
create index if not exists bookings_booking_status_idx on public.bookings (booking_status);
create index if not exists bookings_event_date_idx on public.bookings (event_date);
create index if not exists bookings_created_at_idx on public.bookings (created_at);

-- ----------------------------------------------------------------------------
-- 2. custom_rate_codes
-- ----------------------------------------------------------------------------
create table if not exists public.custom_rate_codes (
  id uuid primary key default gen_random_uuid(),
  code text unique not null
    check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  custom_amount numeric(12,2) not null default 0,
  client_name text,
  client_phone text,
  notes text,
  is_used boolean not null default false,
  used_by_booking_id uuid references public.bookings(id) on delete set null,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists custom_rate_codes_code_idx on public.custom_rate_codes (code);
create index if not exists custom_rate_codes_is_used_idx on public.custom_rate_codes (is_used);
create index if not exists custom_rate_codes_expires_at_idx on public.custom_rate_codes (expires_at);
create index if not exists custom_rate_codes_used_by_booking_idx on public.custom_rate_codes (used_by_booking_id);

-- ----------------------------------------------------------------------------
-- 3. events
-- ----------------------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  artist_name text not null,
  event_title text not null,
  slug text unique not null,
  description text,
  banner_url text,
  venue_name text,
  venue_address text,
  event_date text,
  event_time text,
  is_authorized_seller boolean not null default false,
  external_info_label text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists events_slug_idx on public.events (slug);
create index if not exists events_artist_name_idx on public.events (artist_name);
create index if not exists events_is_published_idx on public.events (is_published);
create index if not exists events_event_date_idx on public.events (event_date);

-- ----------------------------------------------------------------------------
-- 4. ticket_tiers
-- ----------------------------------------------------------------------------
create table if not exists public.ticket_tiers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  tier_name text not null,
  price numeric(12,2) not null default 0,
  total_quantity integer not null default 0,
  sold_quantity integer not null default 0,
  perks_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ticket_tiers_event_id_idx on public.ticket_tiers (event_id);
create index if not exists ticket_tiers_sold_quantity_idx on public.ticket_tiers (sold_quantity);

-- ----------------------------------------------------------------------------
-- 5. tickets
-- ----------------------------------------------------------------------------
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_code text unique not null,
  order_ref text not null,
  event_id uuid not null references public.events(id) on delete cascade,
  tier_id uuid not null references public.ticket_tiers(id) on delete cascade,
  buyer_name text not null,
  buyer_email text not null,
  buyer_phone text,
  quantity integer not null default 1,
  unit_price numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0,
  payment_status text not null default 'PENDING'
    check (payment_status in ('PENDING','CONFIRMED','DISPUTED')),
  check_in_status text not null default 'VALID'
    check (check_in_status in ('VALID','CHECKED_IN','CANCELLED')),
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tickets_ticket_code_idx on public.tickets (ticket_code);
create index if not exists tickets_order_ref_idx on public.tickets (order_ref);
create index if not exists tickets_event_id_idx on public.tickets (event_id);
create index if not exists tickets_tier_id_idx on public.tickets (tier_id);
create index if not exists tickets_buyer_email_idx on public.tickets (buyer_email);
create index if not exists tickets_payment_status_idx on public.tickets (payment_status);
create index if not exists tickets_check_in_status_idx on public.tickets (check_in_status);
create index if not exists tickets_created_at_idx on public.tickets (created_at);

-- ----------------------------------------------------------------------------
-- 6. payments
-- ----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  entity_type text not null
    check (entity_type in ('BOOKING','TICKET')),
  entity_id text not null,
  customer_email text not null,
  customer_phone text,
  amount numeric(12,2) not null default 0,
  gateway text not null
    check (gateway in ('PAYSTACK','MONNIFY')),
  status text not null default 'INITIATED'
    check (status in ('INITIATED','PENDING_VERIFICATION','CONFIRMED','FAILED','DISPUTED')),
  gateway_response jsonb,
  confirmed_by text
    check (confirmed_by in ('WEBHOOK','AUTO_REQUERY','ADMIN_OTP')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_reference_idx on public.payments (reference);
create index if not exists payments_entity_idx on public.payments (entity_type, entity_id);
create index if not exists payments_status_idx on public.payments (status);
create index if not exists payments_gateway_idx on public.payments (gateway);
create index if not exists payments_confirmed_by_idx on public.payments (confirmed_by);
create index if not exists payments_customer_email_idx on public.payments (customer_email);
create index if not exists payments_created_at_idx on public.payments (created_at);

-- ----------------------------------------------------------------------------
-- 7. admin_otp_codes
-- ----------------------------------------------------------------------------
create table if not exists public.admin_otp_codes (
  id uuid primary key default gen_random_uuid(),
  admin_email text not null,
  otp_hash text not null,
  action_type text not null default 'MANUAL_PAYMENT_CONFIRM'
    check (action_type in ('MANUAL_PAYMENT_CONFIRM')),
  target_payment_id uuid references public.payments(id) on delete cascade,
  expires_at timestamptz not null,
  is_used boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists admin_otp_codes_admin_email_idx on public.admin_otp_codes (admin_email);
create index if not exists admin_otp_codes_is_used_idx on public.admin_otp_codes (is_used);
create index if not exists admin_otp_codes_expires_at_idx on public.admin_otp_codes (expires_at);
create index if not exists admin_otp_codes_target_payment_idx on public.admin_otp_codes (target_payment_id);

-- ----------------------------------------------------------------------------
-- 8. payment_audit_logs
-- ----------------------------------------------------------------------------
create table if not exists public.payment_audit_logs (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references public.payments(id) on delete cascade,
  admin_email text not null,
  action text not null,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists payment_audit_logs_payment_id_idx on public.payment_audit_logs (payment_id);
create index if not exists payment_audit_logs_created_at_idx on public.payment_audit_logs (created_at);
create index if not exists payment_audit_logs_admin_email_idx on public.payment_audit_logs (admin_email);

-- ----------------------------------------------------------------------------
-- 9. blocked_dates
-- ----------------------------------------------------------------------------
create table if not exists public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  blocked_date date unique not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create index if not exists blocked_dates_blocked_date_idx on public.blocked_dates (blocked_date);

-- ----------------------------------------------------------------------------
-- 10. platform_settings (single-row config)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id boolean primary key default true check (id = true),
  whatsapp_number text,
  admin_notification_email text,
  default_booking_rate numeric(12,2),
  booking_whatsapp_template text,
  dispute_whatsapp_template text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id) values (true) on conflict do nothing;

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table public.bookings enable row level security;
alter table public.custom_rate_codes enable row level security;
alter table public.events enable row level security;
alter table public.ticket_tiers enable row level security;
alter table public.tickets enable row level security;
alter table public.payments enable row level security;
alter table public.admin_otp_codes enable row level security;
alter table public.payment_audit_logs enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.platform_settings enable row level security;

-- Customer-facing read / write (anon + authenticated). Server mutations use the
-- service-role client which bypasses RLS.
drop policy if exists "public bookings access" on public.bookings;
create policy "public bookings access" on public.bookings
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "public custom rate codes access" on public.custom_rate_codes;
create policy "public custom rate codes access" on public.custom_rate_codes
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "public events access" on public.events;
create policy "public events access" on public.events
  for select to anon, authenticated using (true);

drop policy if exists "public ticket tiers access" on public.ticket_tiers;
create policy "public ticket tiers access" on public.ticket_tiers
  for select to anon, authenticated using (true);

drop policy if exists "public tickets access" on public.tickets;
create policy "public tickets access" on public.tickets
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "public payments access" on public.payments;
create policy "public payments access" on public.payments
  for all to anon, authenticated using (true) with check (true);

-- Admin-sensitive tables: authenticated only.
drop policy if exists "authenticated admin otp codes access" on public.admin_otp_codes;
create policy "authenticated admin otp codes access" on public.admin_otp_codes
  for all to authenticated using (true) with check (true);

drop policy if exists "authenticated payment audit logs access" on public.payment_audit_logs;
create policy "authenticated payment audit logs access" on public.payment_audit_logs
  for all to authenticated using (true) with check (true);

drop policy if exists "authenticated blocked dates access" on public.blocked_dates;
create policy "authenticated blocked dates access" on public.blocked_dates
  for all to authenticated using (true) with check (true);

drop policy if exists "authenticated platform settings access" on public.platform_settings;
create policy "authenticated platform settings access" on public.platform_settings
  for all to authenticated using (true) with check (true);

-- Public read for reference data.
drop policy if exists "public blocked dates read" on public.blocked_dates;
create policy "public blocked dates read" on public.blocked_dates
  for select to anon, authenticated using (true);

drop policy if exists "public platform settings read" on public.platform_settings;
create policy "public platform settings read" on public.platform_settings
  for select to anon, authenticated using (true);

-- ----------------------------------------------------------------------------
-- Storage buckets
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'event-banners',
  'event-banners',
  true,
  10485760,
  array['image/jpeg','image/png','image/webp','image/gif','image/avif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-proofs',
  'payment-proofs',
  false,
  10485760,
  array['image/jpeg','image/png','image/webp','image/heic','application/pdf']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ticket-qrs',
  'ticket-qrs',
  false,
  1048576,
  array['image/png','image/svg+xml']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public event banners read" on storage.objects;
create policy "public event banners read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'event-banners');

drop policy if exists "authenticated event banners write" on storage.objects;
create policy "authenticated event banners write" on storage.objects
  for all to authenticated using (bucket_id = 'event-banners') with check (bucket_id = 'event-banners');

drop policy if exists "authenticated payment proofs access" on storage.objects;
create policy "authenticated payment proofs access" on storage.objects
  for all to authenticated using (bucket_id = 'payment-proofs') with check (bucket_id = 'payment-proofs');

drop policy if exists "authenticated ticket qrs access" on storage.objects;
create policy "authenticated ticket qrs access" on storage.objects
  for all to authenticated using (bucket_id = 'ticket-qrs') with check (bucket_id = 'ticket-qrs');

-- ----------------------------------------------------------------------------
-- Atomic RPC: safely increment sold_quantity (prevents overselling)
-- Returns new sold_quantity on success, -1 if insufficient inventory.
-- ----------------------------------------------------------------------------
create or replace function public.increment_tier_sold_quantity(
  p_tier_id uuid,
  p_qty integer default 1
)
returns integer
language plpgsql
as $$
declare
  v_new_sold integer;
begin
  update public.ticket_tiers
  set sold_quantity = sold_quantity + p_qty,
      updated_at = now()
  where id = p_tier_id
    and sold_quantity + p_qty <= total_quantity
  returning sold_quantity into v_new_sold;

  if v_new_sold is null then
    return -1;
  end if;

  return v_new_sold;
end;
$$;

-- ----------------------------------------------------------------------------
-- Atomic RPC: mark a custom_rate_code as used
-- Returns true if marked, false if already used, expired, or not found.
-- ----------------------------------------------------------------------------
create or replace function public.mark_rate_code_used(
  p_code text,
  p_booking_id uuid
)
returns boolean
language plpgsql
as $$
declare
  v_updated integer;
begin
  update public.custom_rate_codes
  set is_used = true,
      used_by_booking_id = p_booking_id
  where code = p_code
    and is_used = false
    and (expires_at is null or expires_at > now())
  returning 1 into v_updated;

  if v_updated is null then
    return false;
  end if;

  return true;
end;
$$;

-- ----------------------------------------------------------------------------
-- Atomic RPC: confirm payment and update related records atomically
-- Returns true if confirmed, false if already confirmed or not found.
-- ----------------------------------------------------------------------------
create or replace function public.confirm_payment_atomic(p_payment_id uuid, p_confirmed_by text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.payments
  set status = 'CONFIRMED',
      confirmed_by = p_confirmed_by,
      confirmed_at = coalesce(confirmed_at, now()),
      updated_at = now()
  where id = p_payment_id
    and status <> 'CONFIRMED'
  returning 1 into v_updated;

  return coalesce(v_updated, 0) = 1;
end;
$$;

-- ----------------------------------------------------------------------------
-- Indexes for reconciliation and audit logging
-- ----------------------------------------------------------------------------
create index if not exists admin_otp_codes_lookup_idx
  on public.admin_otp_codes (target_payment_id, is_used, expires_at);
create index if not exists payment_audit_logs_payment_idx
  on public.payment_audit_logs (payment_id, created_at desc);

-- ============================================================================
-- End of production_schema.sql
-- ============================================================================
