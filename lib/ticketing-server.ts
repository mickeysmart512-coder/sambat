import crypto from 'crypto';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { PaystackVerificationData } from '@/lib/paystack';

function generateTicketCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const segment = () => {
    const bytes = crypto.randomBytes(4);
    let out = '';
    for (let i = 0; i < 4; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  };
  return `SMBT-${segment()}-${segment()}`;
}

export async function fulfillPaidOrder(
  reference: string,
  verification: PaystackVerificationData,
  siteOrigin?: string
) {
  const supabase = getSupabaseAdminClient();

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('*, tour:tours(*), items:order_items(*)')
    .eq('reference', reference)
    .maybeSingle();

  if (orderError) throw new Error(orderError.message);
  if (!order) throw new Error('Order record not found.');

  if (verification.status !== 'success') {
    throw new Error(`Payment status is "${verification.status}", not successful.`);
  }

  const expectedKobo = Math.round(Number(order.amount) * 100);
  if (Number(verification.amount) < expectedKobo) {
    throw new Error('Verified payment amount is less than order total.');
  }

  if (
    verification.currency &&
    order.currency &&
    verification.currency.toUpperCase() !== String(order.currency).toUpperCase()
  ) {
    throw new Error('Payment currency mismatch.');
  }

  // Atomic conditional transition: only transition PENDING -> PAID once
  await supabase
    .from('orders')
    .update({
      status: 'PAID',
      payment_status: 'SUCCESS',
      payment_ref: verification.reference || reference,
      paid_at: verification.paid_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', order.id)
    .eq('status', 'PENDING');

  // Check if tickets were already issued (idempotency guard for webhook retries / redirect races)
  const { data: existingTickets, error: ticketsFetchError } = await supabase
    .from('tickets')
    .select('*')
    .eq('order_id', order.id)
    .order('created_at', { ascending: true });

  if (ticketsFetchError) throw new Error(ticketsFetchError.message);

  let issuedTickets = existingTickets || [];

  if (issuedTickets.length === 0) {
    const baseUrl =
      siteOrigin ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXTAUTH_URL ||
      'https://djsambat.com';

    const rowsToInsert: Array<{
      order_id: string;
      tour_id: string;
      ticket_tier_id: string;
      tier_name: string;
      ticket_code: string;
      qr_payload: string;
      holder_name: string;
      holder_email: string;
      holder_phone: string;
      status: string;
    }> = [];

    const items = Array.isArray(order.items) ? order.items : [];
    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity || 1));
      for (let i = 0; i < qty; i++) {
        const ticketCode = generateTicketCode();
        rowsToInsert.push({
          order_id: order.id,
          tour_id: order.tour_id,
          ticket_tier_id: item.ticket_tier_id,
          tier_name: item.tier_name,
          ticket_code: ticketCode,
          qr_payload: `${baseUrl.replace(/\/$/, '')}/tickets?code=${encodeURIComponent(ticketCode)}`,
          holder_name: order.buyer_name,
          holder_email: order.email,
          holder_phone: order.phone,
          status: 'VALID',
        });
      }
    }

    if (rowsToInsert.length > 0) {
      const { data: insertedTickets, error: insertError } = await supabase
        .from('tickets')
        .insert(rowsToInsert)
        .select('*');

      if (insertError) throw new Error(insertError.message);
      issuedTickets = insertedTickets || [];
    }

    // Optional Discord notification (non-blocking)
    const discordWebhook = process.env.DISCORD_WEBHOOK_URL;
    if (discordWebhook) {
      const summary = items.map((i: any) => `${i.quantity}x ${i.tier_name}`).join(', ');
      const showLabel = order.tour ? `${order.tour.city} — ${order.tour.venue} (${order.tour.date})` : order.tour_id;
      fetch(discordWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: `**Paid Ticket Order ${order.reference}**\nBuyer: ${order.buyer_name} (${order.email} / ${order.phone})\nShow: ${showLabel}\nTickets: ${summary}\nAmount: ${order.currency} ${Number(order.amount).toLocaleString()}`,
        }),
      }).catch((err) => console.error('Discord notification error:', err));
    }
  }

  const { data: refreshedOrder } = await supabase
    .from('orders')
    .select('*, tour:tours(*), items:order_items(*)')
    .eq('id', order.id)
    .single();

  return {
    order: refreshedOrder || { ...order, status: 'PAID', payment_status: 'SUCCESS' },
    tickets: issuedTickets,
  };
}

export async function releaseFailedOrderInventory(reference: string, paymentStatus = 'FAILED') {
  const supabase = getSupabaseAdminClient();
  const { data: order } = await supabase
    .from('orders')
    .select('id, status')
    .eq('reference', reference)
    .maybeSingle();

  if (!order || order.status === 'PAID' || order.status === 'FULFILLED') {
    return;
  }

  const { error } = await supabase.rpc('release_order_inventory', {
    p_order_id: order.id,
  });

  if (error) {
    console.error('Failed releasing inventory for failed order:', error.message);
  }

  await supabase
    .from('orders')
    .update({
      payment_status: paymentStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', order.id)
    .neq('status', 'PAID');
}
