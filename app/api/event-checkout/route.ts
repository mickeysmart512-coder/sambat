import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { initializePaystackTransaction } from '@/lib/paystack';

function ticketCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(10);
  const segment = (offset: number) => Array.from(bytes.slice(offset, offset + 4), (b) => alphabet[b % alphabet.length]).join('');
  return `SMBE-${segment(0)}-${segment(4)}${segment(8).slice(0, 2)}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const eventId = String(body.eventId || '').trim();
    const tierId = String(body.tierId || '').trim();
    const quantity = Math.max(1, Math.floor(Number(body.quantity) || 1));
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    if (!eventId || !tierId || name.length < 2 || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json({ error: 'Event, tier, name, and a valid email are required.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const [{ data: event, error: eventError }, { data: tier, error: tierError }] = await Promise.all([
      supabase.from('events').select('*').eq('id', eventId).eq('is_published', true).maybeSingle(),
      supabase.from('ticket_tiers').select('*').eq('id', tierId).eq('event_id', eventId).maybeSingle(),
    ]);
    if (eventError || tierError) throw eventError || tierError;
    if (!event) return NextResponse.json({ error: 'Event is not available.' }, { status: 404 });
    if (!event.is_authorized_seller) return NextResponse.json({ error: 'This event is partner showcase / information only.' }, { status: 400 });
    if (!tier) return NextResponse.json({ error: 'Ticket tier not found.' }, { status: 404 });

    const remaining = Number(tier.total_quantity) - Number(tier.sold_quantity || 0);
    if (quantity > remaining) return NextResponse.json({ error: `Only ${remaining} ticket(s) remain.` }, { status: 409 });

    const { data: newSold, error: reserveError } = await supabase.rpc('increment_tier_sold_quantity', {
      p_tier_id: tierId,
      p_qty: quantity,
    });
    if (reserveError) throw reserveError;
    if (Number(newSold) < 0) return NextResponse.json({ error: 'Tickets are sold out.' }, { status: 409 });

    const amount = Number(tier.price) * quantity;
    const orderRef = `SMBE-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const { data: payment, error: paymentError } = await supabase.from('payments').insert([{
      reference: orderRef,
      entity_type: 'TICKET',
      entity_id: eventId,
      customer_email: email,
      customer_phone: phone,
      amount,
      gateway: 'PAYSTACK',
      status: 'INITIATED',
      gateway_response: { tierId, quantity, buyerName: name },
    }]).select('*').single();
    if (paymentError) {
      await supabase.rpc('increment_tier_sold_quantity', { p_tier_id: tierId, p_qty: -quantity });
      throw paymentError;
    }

    const url = new URL(request.url);
    const origin = process.env.NEXT_PUBLIC_SITE_URL || `${url.protocol}//${url.host}`;
    try {
      const paystack = await initializePaystackTransaction({
        email,
        amountNaira: amount,
        currency: 'NGN',
        reference: orderRef,
        callbackUrl: `${origin.replace(/\/$/, '')}/events/${encodeURIComponent(event.slug)}?payment_ref=${encodeURIComponent(orderRef)}&email=${encodeURIComponent(email)}`,
        metadata: { eventId, tierId, quantity, buyerName: name, phone, paymentId: payment.id },
      });
      await supabase.from('payments').update({
        status: 'PENDING_VERIFICATION',
        gateway_response: { ...(payment.gateway_response || {}), authorizationUrl: paystack.authorizationUrl, accessCode: paystack.accessCode },
      }).eq('id', payment.id);
      return NextResponse.json({ authorizationUrl: paystack.authorizationUrl, reference: orderRef, amount }, { status: 201 });
    } catch (error: any) {
      await supabase.rpc('increment_tier_sold_quantity', { p_tier_id: tierId, p_qty: -quantity });
      await supabase.from('payments').update({ status: 'FAILED', gateway_response: { error: error?.message } }).eq('id', payment.id);
      return NextResponse.json({ error: error?.message || 'Unable to start payment.' }, { status: 502 });
    }
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to start event checkout.' }, { status: 500 });
  }
}
