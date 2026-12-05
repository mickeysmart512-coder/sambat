export { POST } from '@/app/api/payments/reverify/route';

import { NextResponse } from 'next/server';
import { verifyPaystackTransaction } from '@/lib/paystack';
import { fulfillPaidOrder, releaseFailedOrderInventory } from '@/lib/ticketing-server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export async function GET(request: Request) {
  const reference = new URL(request.url).searchParams.get('reference')?.trim();
  if (!reference) return NextResponse.json({ error: 'Transaction reference is required.' }, { status: 400 });
  const supabase = getSupabaseAdminClient();
  const { data: payment, error } = await supabase.from('payments').select('*').eq('reference', reference).maybeSingle();
  if (error) throw error;
  if (!payment) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });

  let tickets: any[] = [];
  if (payment.entity_type === 'TICKET') {
    const { data } = await supabase.from('tickets').select('*').eq('order_ref', reference);
    tickets = data || [];
  }
  const { data: booking } = payment.entity_type === 'BOOKING'
    ? await supabase.from('bookings').select('*').eq('id', payment.entity_id).maybeSingle()
    : { data: null };
  return NextResponse.json({ verified: payment.status === 'CONFIRMED', payment, tickets, booking });
}
