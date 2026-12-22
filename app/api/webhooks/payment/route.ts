import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { verifyPaystackWebhookSignature } from '@/lib/paystack';
import { issuePaymentEntity } from '@/lib/payment-confirmation';

export async function POST(request: Request) {
  const raw = await request.text();
  const paystackSignature = request.headers.get('x-paystack-signature');
  const monnifySignature = request.headers.get('monnify-signature');

  const paystackValid = verifyPaystackWebhookSignature(raw, paystackSignature);
  const monnifyValid = monnifySignature && process.env.MONNIFY_SECRET_KEY
    ? monnifySignature === crypto.createHmac('sha512', process.env.MONNIFY_SECRET_KEY).update(raw).digest('hex')
    : false;

  if (!paystackValid && !monnifyValid) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  try {
    const payload = JSON.parse(raw);
    const reference = paystackValid
      ? String(payload?.data?.reference || '')
      : String(payload?.eventData?.paymentReference || payload?.paymentReference || payload?.transactionReference || '');
    const success = paystackValid
      ? payload?.event === 'charge.success'
      : payload?.eventType === 'SUCCESSFUL_TRANSACTION' || payload?.paymentStatus === 'PAID';

    if (!reference) return NextResponse.json({ received: true });
    const supabase = getSupabaseAdminClient();
    const { data: payment, error } = await supabase.from('payments').select('*').eq('reference', reference).maybeSingle();
    if (error) throw error;
    if (!payment) return NextResponse.json({ received: true });

    if (success) {
      if (Number(payload?.data?.amount || payload?.eventData?.amountPaid || 0) > 0) {
        const gatewayAmount = paystackValid
          ? Number(payload.data.amount)
          : Math.round(Number(payload.eventData?.amountPaid || payload.amountPaid || 0) * 100);
        if (gatewayAmount < Math.round(Number(payment.amount) * 100)) {
          await supabase.from('payments').update({ status: 'DISPUTED', gateway_response: { ...(payment.gateway_response || {}), webhook: payload } }).eq('id', payment.id);
          return NextResponse.json({ received: true, disputed: true });
        }
      }
      await supabase.from('payments').update({ gateway_response: { ...(payment.gateway_response || {}), webhook: payload } }).eq('id', payment.id);
      await issuePaymentEntity({ ...payment, gateway_response: { ...(payment.gateway_response || {}), webhook: payload } }, 'WEBHOOK');
    } else {
      await supabase.from('payments').update({ status: 'FAILED', gateway_response: { ...(payment.gateway_response || {}), webhook: payload } }).eq('id', payment.id);
    }
    return NextResponse.json({ received: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Webhook processing failed.' }, { status: 500 });
  }
}
