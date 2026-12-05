import crypto from 'crypto';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export function makeTicketCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  const token = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('').slice(0, 8);
  return `SMBE-${token.slice(0, 4)}-${token.slice(4)}`;
}

export async function issuePaymentEntity(payment: any, confirmedBy: 'WEBHOOK' | 'AUTO_REQUERY' | 'ADMIN_OTP') {
  const supabase = getSupabaseAdminClient();
  const { data: claimed, error: claimError } = await supabase.rpc('confirm_payment_atomic', {
    p_payment_id: payment.id,
    p_confirmed_by: confirmedBy,
  });
  if (claimError) throw claimError;

  if (payment.entity_type === 'BOOKING') {
    if (claimed) {
      await supabase.from('bookings').update({
        payment_status: 'CONFIRMED',
        booking_status: 'CONFIRMED',
      }).or(`id.eq.${payment.entity_id}`);
    }
    const { data: booking } = await supabase.from('bookings').select('*').eq('id', payment.entity_id).maybeSingle();
    return { claimed: Boolean(claimed), booking, tickets: [] };
  }

  const metadata = payment.gateway_response || {};
  const tierId = String(metadata.tierId || '');
  const quantity = Math.max(1, Number(metadata.quantity) || 1);
  const { data: existing } = await supabase.from('tickets').select('*').eq('order_ref', payment.reference).limit(quantity);
  let tickets = existing || [];

  if (tickets.length === 0 && claimed) {
    const [{ data: event }, { data: tier }] = await Promise.all([
      supabase.from('events').select('*').eq('id', payment.entity_id).maybeSingle(),
      tierId ? supabase.from('ticket_tiers').select('*').eq('id', tierId).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const rows = Array.from({ length: quantity }, () => ({
      ticket_code: makeTicketCode(),
      order_ref: payment.reference,
      event_id: payment.entity_id,
      tier_id: tierId,
      buyer_name: String(metadata.buyerName || payment.customer_email),
      buyer_email: payment.customer_email,
      buyer_phone: payment.customer_phone,
      quantity: 1,
      unit_price: Number(tier?.price || 0),
      total_amount: Number(tier?.price || 0),
      payment_status: 'CONFIRMED',
      check_in_status: 'VALID',
    }));
    const { data: inserted, error } = await supabase.from('tickets').insert(rows).select('*');
    if (error) throw error;
    tickets = inserted || [];
  }

  const ticketRows = tickets.map((ticket: any) => ({
    ...ticket,
    qr_payload: `${process.env.NEXT_PUBLIC_SITE_URL || ''}/tickets?code=${encodeURIComponent(ticket.ticket_code)}`,
    holder_name: ticket.buyer_name,
    holder_email: ticket.buyer_email,
    holder_phone: ticket.buyer_phone,
  }));
  return { claimed: Boolean(claimed), tickets: ticketRows, booking: null };
}

export async function sendConfirmationEmail(email: string, subject: string, html: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.TICKET_EMAIL_FROM || 'DJ Sambat <tickets@djsambat.com>',
      to: [email],
      subject,
      html,
    }),
  });
  return response.ok;
}
