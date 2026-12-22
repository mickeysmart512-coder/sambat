import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { verifyPaystackTransaction } from '@/lib/paystack';

function code() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  const token = Array.from(bytes, (b) => chars[b % chars.length]).join('').slice(0, 8);
  return `SMBE-${token.slice(0, 4)}-${token.slice(4)}`;
}

async function sendTicketEmail(email: string, name: string, eventTitle: string, tickets: any[]) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  const codes = tickets.map((ticket) => ticket.ticket_code).join(', ');
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.TICKET_EMAIL_FROM || 'DJ Sambat <tickets@djsambat.com>',
      to: [email],
      subject: `Your official ticket for ${eventTitle}`,
      html: `<h2>Payment Successful!</h2><p>Hi ${name}, your official ticket for <strong>${eventTitle}</strong> is confirmed.</p><p>Ticket code(s): <strong>${codes}</strong></p><p>Present the QR pass at the gate.</p>`,
    }),
  }).catch((error) => console.error('Ticket email failed:', error));
}

export async function GET(request: Request) {
  try {
    const ref = new URL(request.url).searchParams.get('reference')?.trim();
    if (!ref) return NextResponse.json({ error: 'Payment reference is required.' }, { status: 400 });
    const supabase = getSupabaseAdminClient();
    const { data: payment, error } = await supabase.from('payments').select('*').eq('reference', ref).maybeSingle();
    if (error) throw error;
    if (!payment) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });

    const verification = await verifyPaystackTransaction(ref);
    if (verification.status !== 'success') return NextResponse.json({ verified: false, status: verification.status }, { status: 402 });
    if (Number(verification.amount) < Math.round(Number(payment.amount) * 100)) {
      return NextResponse.json({ verified: false, error: 'Verified amount is less than the ticket total.' }, { status: 400 });
    }

    const gateway = payment.gateway_response || {};
    const quantity = Math.max(1, Number(gateway.quantity) || 1);
    const tierId = String(gateway.tierId || '');

    const { data: event } = await supabase.from('events').select('*').eq('id', payment.entity_id).single();
    const { data: tier } = await supabase.from('ticket_tiers').select('*').eq('id', tierId).single();

    const { data: existing } = await supabase.from('tickets').select('*').eq('order_ref', ref).limit(quantity);
    let issued = existing || [];

    if (issued.length === 0) {
      const rows = Array.from({ length: quantity }, () => ({
        ticket_code: code(),
        order_ref: ref,
        event_id: payment.entity_id,
        tier_id: tierId,
        buyer_name: String(gateway.buyerName || payment.customer_email),
        buyer_email: payment.customer_email,
        buyer_phone: payment.customer_phone,
        quantity: 1,
        unit_price: Number(tier?.price || 0),
        total_amount: Number(tier?.price || 0),
        payment_status: 'CONFIRMED',
        check_in_status: 'VALID',
      }));
      const { data: inserted, error: insertError } = await supabase.from('tickets').insert(rows).select('*');
      if (insertError) throw insertError;
      issued = inserted || [];
    }

    await supabase.from('payments').update({
      status: 'CONFIRMED',
      confirmed_by: 'AUTO_REQUERY',
      confirmed_at: new Date().toISOString(),
      gateway_response: { ...gateway, ...(typeof verification.gateway_response === 'object' && verification.gateway_response ? verification.gateway_response : {}) },
    }).eq('id', payment.id);

    await sendTicketEmail(payment.customer_email, String(gateway.buyerName || payment.customer_email), event?.event_title || 'DJ Sambat Event', issued);

    return NextResponse.json({
      verified: true,
      payment,
      event,
      tickets: issued.map((ticket: any) => ({
        ...ticket,
        ticket_code: ticket.ticket_code,
        qr_payload: `${process.env.NEXT_PUBLIC_SITE_URL || ''}/tickets?code=${encodeURIComponent(ticket.ticket_code)}`,
        holder_name: ticket.buyer_name,
        holder_email: ticket.buyer_email,
        holder_phone: ticket.buyer_phone,
        tier_name: tier?.tier_name,
      })),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to verify event payment.' }, { status: 500 });
  }
}
