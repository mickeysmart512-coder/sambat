import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { calculateOrder, makeOrderReference, normalisePhone, type CheckoutItem } from '@/lib/ticketing';
import { initializePaystackTransaction } from '@/lib/paystack';

const requests = new Map<string, { count: number; reset: number }>();

function rateLimited(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const now = Date.now();
  const entry = requests.get(ip);
  if (!entry || entry.reset < now) {
    requests.set(ip, { count: 1, reset: now + 60_000 });
    return false;
  }
  entry.count++;
  return entry.count > 12;
}

export async function POST(request: Request) {
  if (rateLimited(request)) {
    return NextResponse.json(
      { error: 'Too many checkout attempts. Please wait a moment and try again.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const idempotencyKey = String(body.idempotencyKey || '').trim();
    if (!/^[a-zA-Z0-9_-]{16,128}$/.test(idempotencyKey)) {
      return NextResponse.json({ error: 'Invalid checkout session key.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();

    // Idempotency: return existing order cleanly
    const { data: existingOrder } = await supabase
      .from('orders')
      .select('*, tour:tours(*), items:order_items(*)')
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle();

    if (existingOrder) {
      if (existingOrder.status === 'PAID' || existingOrder.status === 'FULFILLED') {
        const { data: tickets } = await supabase
          .from('tickets')
          .select('*')
          .eq('order_id', existingOrder.id);
        return NextResponse.json({
          order: existingOrder,
          tickets: tickets || [],
          alreadyPaid: true,
        });
      }

      const authUrl = existingOrder.metadata?.authorizationUrl;
      if (existingOrder.status === 'PENDING' && authUrl) {
        return NextResponse.json({
          order: existingOrder,
          authorizationUrl: authUrl,
          accessCode: existingOrder.metadata?.accessCode,
          reference: existingOrder.reference,
        });
      }
    }

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid full name and email address.' }, { status: 400 });
    }

    const phone = normalisePhone(String(body.phone || ''));
    const tourId = String(body.tourId || '').trim();
    if (!tourId) {
      return NextResponse.json({ error: 'Select an event first.' }, { status: 400 });
    }

    const { data: tour, error: tourError } = await supabase
      .from('tours')
      .select('*, ticket_tiers(*)')
      .eq('id', tourId)
      .single();

    if (tourError || !tour || !tour.ticketing_enabled || tour.status === 'SOLD OUT') {
      return NextResponse.json(
        { error: tour?.sold_out_message || 'Tickets are currently unavailable for this show.' },
        { status: 400 }
      );
    }

    const now = new Date();
    if (
      (tour.sale_starts_at && new Date(tour.sale_starts_at) > now) ||
      (tour.sale_ends_at && new Date(tour.sale_ends_at) < now)
    ) {
      return NextResponse.json({ error: 'Ticket sales window is not open right now.' }, { status: 400 });
    }

    const formattedTiers = (tour.ticket_tiers || []).map((t: any) => ({
      id: t.id,
      name: t.name,
      price: Number(t.price || 0),
      quantity: Number(t.quantity || 0),
      sold: Number(t.sold || 0),
      perOrderLimit: t.per_order_limit,
    }));

    const itemsInput = Array.isArray(body.items) ? (body.items as CheckoutItem[]) : [];
    const calculation = calculateOrder(itemsInput, formattedTiers, Number(tour.per_order_limit || 6));

    // Reserve stock atomically before creating order
    const { error: reserveError } = await supabase.rpc('reserve_ticket_tiers', {
      p_items: calculation.priced.map((p) => ({
        tierId: p.tier.id,
        quantity: p.quantity,
      })),
    });

    if (reserveError) {
      return NextResponse.json(
        { error: reserveError.message || 'Not enough tickets remaining.' },
        { status: 409 }
      );
    }

    const reference = makeOrderReference();
    const { data: createdOrder, error: createError } = await supabase
      .from('orders')
      .insert([
        {
          reference,
          idempotency_key: idempotencyKey,
          tour_id: tour.id,
          buyer_name: name,
          email,
          phone,
          notes: body.notes ? String(body.notes).slice(0, 500) : null,
          currency: tour.currency || 'NGN',
          amount: calculation.amount,
          status: 'PENDING',
          payment_provider: 'paystack',
          payment_status: 'PENDING',
        },
      ])
      .select('*')
      .single();

    if (createError || !createdOrder) {
      // Compensating release if insert failed
      for (const p of calculation.priced) {
        await supabase
          .from('ticket_tiers')
          .update({ sold: Math.max(0, p.tier.sold) })
          .eq('id', p.tier.id);
      }
      throw new Error(createError?.message || 'Unable to create ticket order.');
    }

    const { error: itemsError } = await supabase.from('order_items').insert(
      calculation.priced.map(({ tier, quantity }) => ({
        order_id: createdOrder.id,
        ticket_tier_id: tier.id,
        tier_name: tier.name,
        unit_price: tier.price,
        quantity,
      }))
    );

    if (itemsError) {
      await supabase.rpc('release_order_inventory', { p_order_id: createdOrder.id });
      throw new Error(itemsError.message);
    }

    const requestUrl = new URL(request.url);
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      `${requestUrl.protocol}//${requestUrl.host}`;
    const callbackUrl = `${origin.replace(/\/$/, '')}/tour?payment_ref=${encodeURIComponent(reference)}`;

    try {
      const paystack = await initializePaystackTransaction({
        email,
        amountNaira: calculation.amount,
        currency: tour.currency || 'NGN',
        reference,
        callbackUrl,
        metadata: {
          orderId: createdOrder.id,
          tourId: tour.id,
          buyerName: name,
          phone,
          items: calculation.priced.map((p) => `${p.quantity}x ${p.tier.name}`).join(', '),
        },
      });

      const { data: updatedOrder } = await supabase
        .from('orders')
        .update({
          payment_ref: paystack.reference,
          metadata: {
            authorizationUrl: paystack.authorizationUrl,
            accessCode: paystack.accessCode,
          },
          updated_at: new Date().toISOString(),
        })
        .eq('id', createdOrder.id)
        .select('*, tour:tours(*), items:order_items(*)')
        .single();

      return NextResponse.json(
        {
          order: updatedOrder || createdOrder,
          authorizationUrl: paystack.authorizationUrl,
          accessCode: paystack.accessCode,
          reference: paystack.reference,
        },
        { status: 201 }
      );
    } catch (paystackError: any) {
      await supabase.rpc('release_order_inventory', { p_order_id: createdOrder.id });
      return NextResponse.json(
        { error: paystackError?.message || 'Payment gateway initialization failed.' },
        { status: 502 }
      );
    }
  } catch (error: any) {
    console.error('Checkout error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not start checkout.' },
      { status: 400 }
    );
  }
}
