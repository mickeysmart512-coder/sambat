import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { initializePaystackTransaction } from '@/lib/paystack';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const amount = Number(body.amount);
    const bookingRef = String(body.bookingRef || '').trim();
    if (!/^\S+@\S+\.\S+$/.test(email) || !Number.isFinite(amount) || amount <= 0 || !bookingRef) {
      return NextResponse.json({ error: 'Valid booking, email, and amount are required.' }, { status: 400 });
    }
    const supabase = getSupabaseAdminClient();
    const { data: booking, error } = await supabase.from('bookings').select('*').or(`booking_ref.eq.${bookingRef},reference.eq.${bookingRef}`).maybeSingle();
    if (error) throw error;
    if (!booking) return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });

    const reference = `PAY-BK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const { data: payment, error: paymentError } = await supabase.from('payments').insert([{
      reference,
      entity_type: 'BOOKING',
      entity_id: booking.id,
      customer_email: email,
      customer_phone: booking.client_phone || booking.phone,
      amount,
      gateway: 'PAYSTACK',
      status: 'INITIATED',
      gateway_response: {},
    }]).select('*').single();
    if (paymentError) throw paymentError;

    const url = new URL(request.url);
    const origin = process.env.NEXT_PUBLIC_SITE_URL || `${url.protocol}//${url.host}`;
    try {
      const paystack = await initializePaystackTransaction({
        email,
        amountNaira: amount,
        currency: 'NGN',
        reference,
        callbackUrl: `${origin.replace(/\/$/, '')}/booking?payment_ref=${encodeURIComponent(reference)}`,
        metadata: { bookingId: booking.id, bookingRef },
      });
      await supabase.from('payments').update({ status: 'PENDING_VERIFICATION', gateway_response: { authorizationUrl: paystack.authorizationUrl } }).eq('id', payment.id);
      return NextResponse.json({ authorizationUrl: paystack.authorizationUrl, reference });
    } catch (error: any) {
      await supabase.from('payments').update({ status: 'FAILED', gateway_response: { error: error?.message } }).eq('id', payment.id);
      return NextResponse.json({ error: error?.message || 'Unable to initialize booking payment.' }, { status: 502 });
    }
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to create booking checkout.' }, { status: 500 });
  }
}
