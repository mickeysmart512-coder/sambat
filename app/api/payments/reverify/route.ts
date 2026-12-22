import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { verifyPaystackTransaction } from '@/lib/paystack';
import { issuePaymentEntity, sendConfirmationEmail } from '@/lib/payment-confirmation';

async function verifyMonnify(reference: string) {
  const base = process.env.MONNIFY_BASE_URL || 'https://api.monnify.com';
  const key = process.env.MONNIFY_API_KEY;
  const secret = process.env.MONNIFY_SECRET_KEY;
  if (!key || !secret) throw new Error('Monnify credentials are not configured.');
  const auth = await fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}` },
    cache: 'no-store',
  });
  const authPayload = await auth.json();
  const token = authPayload?.responseBody?.accessToken;
  if (!auth.ok || !token) throw new Error(authPayload?.responseMessage || 'Monnify authentication failed.');
  const response = await fetch(`${base}/api/v2/transactions/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.responseMessage || 'Monnify verification failed.');
  const body = payload?.responseBody || {};
  return { status: body.paymentStatus === 'PAID' ? 'success' : String(body.paymentStatus || 'pending').toLowerCase(), amount: Number(body.amountPaid || body.amount || 0) * 100, currency: body.currencyCode || 'NGN', reference: body.transactionReference || reference, gateway_response: body };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const reference = String(body.reference || '').trim();
    if (!reference) return NextResponse.json({ error: 'Transaction reference is required.' }, { status: 400 });

    const supabase = getSupabaseAdminClient();
    const { data: payment, error } = await supabase.from('payments').select('*').eq('reference', reference).maybeSingle();
    if (error) throw error;
    if (!payment) return NextResponse.json({ error: 'Payment reference not found.' }, { status: 404 });

    if (payment.status === 'CONFIRMED') {
      const result = await issuePaymentEntity(payment, 'AUTO_REQUERY');
      return NextResponse.json({ verified: true, status: 'CONFIRMED', ...result });
    }

    let verification: any;
    try {
      verification = payment.gateway === 'MONNIFY'
        ? await verifyMonnify(reference)
        : await verifyPaystackTransaction(reference);
    } catch (gatewayError: any) {
      return NextResponse.json({ verified: false, status: 'PENDING_VERIFICATION', error: gatewayError?.message }, { status: 502 });
    }

    const status = String(verification.status || '').toLowerCase();
    if (status === 'success' || status === 'paid') {
      if (Number(verification.amount) < Math.round(Number(payment.amount) * 100)) {
        return NextResponse.json({ verified: false, status: 'DISPUTED', error: 'Gateway amount does not match the payment total.' }, { status: 409 });
      }
      await supabase.from('payments').update({ gateway_response: { ...(payment.gateway_response || {}), ...(verification.gateway_response && typeof verification.gateway_response === 'object' ? verification.gateway_response : {}) } }).eq('id', payment.id);
      const refreshed = { ...payment, gateway_response: { ...(payment.gateway_response || {}), ...((verification.gateway_response && typeof verification.gateway_response === 'object') ? verification.gateway_response : {}) } };
      const result = await issuePaymentEntity(refreshed, 'AUTO_REQUERY');

      const confirmationHtml = payment.entity_type === 'TICKET'
        ? `<h2>Payment Successful!</h2><p>Your official ticket is confirmed.</p>${result.tickets.map((ticket: any) => `<p><strong>${ticket.ticket_code}</strong></p>`).join('')}`
        : '<h2>Payment Successful!</h2><p>Your booking payment is confirmed.</p>';
      await sendConfirmationEmail(payment.customer_email, 'DJ Sambat payment confirmed', confirmationHtml);

      return NextResponse.json({ verified: true, status: 'CONFIRMED', ...result });
    }

    if (status !== 'failed' && status !== 'abandoned') {
      await supabase.from('payments').update({ status: 'DISPUTED', gateway_response: { ...(payment.gateway_response || {}), gatewayStatus: status } }).eq('id', payment.id);
      return NextResponse.json({ verified: false, status: 'DISPUTED', escalate: true, gatewayStatus: status, reference, entityType: payment.entity_type, amount: payment.amount, customerPhone: payment.customer_phone, customerEmail: payment.customer_email });
    }

    await supabase.from('payments').update({ status: 'FAILED', gateway_response: { ...(payment.gateway_response || {}), gatewayStatus: status } }).eq('id', payment.id);
    return NextResponse.json({ verified: false, status: 'FAILED', gatewayStatus: status });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to re-query payment.' }, { status: 500 });
  }
}
