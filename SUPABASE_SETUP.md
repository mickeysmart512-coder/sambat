# Supabase setup

## 1. Find project values

In your Supabase dashboard:

1. Open **Project Settings** → **API Keys**.
2. Copy **Project URL** into `NEXT_PUBLIC_SUPABASE_URL`.
3. Copy the **Publishable/anon public key** into `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Copy a **Secret key** (recommended) or legacy **service_role key** into `SUPABASE_SERVICE_ROLE_KEY`.

The server key must never be placed in a browser, committed to Git, or shared publicly. The app also accepts `SUPABASE_SECRET_KEY` as the modern server-key name.

The configured project URL is:
`https://khdllpebpbxbinysjoupc.supabase.co`

## 2. Create database tables

In Supabase, open **SQL Editor**, paste the contents of:
`supabase/migrations/20261127000000_project_forms.sql`, then run it.

## 3. Run the app

Restart Next.js after changing `.env`:

```powershell
npm run dev
```

Open:
`http://localhost:3000/studio-sambat-hq`

## 4. Forms stored in Supabase

- Booking requests: `bookings`
- Ticket checkout: `orders` and `order_items`
- Tour/VIP alerts: `vip_waitlist`
- Tour management: `tours` and `ticket_tiers`
- Negotiation codes: `negotiation_codes`
- State pricing: `state_prices`
- Dashboard settings: `settings`
- Gallery/catalog: `catalog`
